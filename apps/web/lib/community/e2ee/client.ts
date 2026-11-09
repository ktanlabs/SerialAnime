import { decryptMessage, encryptMessage, generateDeviceKeys, parseEnvelope, safetyNumber, type SendingDevice, type TargetDevice } from "@serialanime/shared";

/**
 * İSTEMCİ tarafı şifreli mesajlaşma yardımcıları (yalnızca tarayıcıda çalışır). Özel anahtar çıkarılamaz bir `CryptoKey` olarak
 * IndexedDB'de durur ve sunucuya asla gönderilmez. Kriptografi `@serialanime/shared` içindeki `e2ee-v1`'dedir (ADR 0018).
 */
const DB_NAME = "serialanime-e2ee";
const STORE = "devices";

interface StoredDevice {
  key: string; // userId
  deviceId: string;
  publicKey: string;
  privateKey: CryptoKey;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readStored(userId: string): Promise<StoredDevice | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).get(userId);
    request.onsuccess = () => resolve(request.result as StoredDevice | undefined);
    request.onerror = () => reject(request.error);
  });
}

async function writeStored(record: StoredDevice): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export function isE2eeSupported(): boolean {
  return typeof indexedDB !== "undefined" && typeof crypto !== "undefined" && Boolean(crypto.subtle);
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Tarayıcı";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

/** Bu tarayıcının cihaz anahtarı: yoksa (ya da sunucuda iptal edilmişse) yenisi üretilip kaydedilir. */
export async function ensureDevice(userId: string): Promise<SendingDevice> {
  const existing = await readStored(userId);
  if (existing) {
    const response = await fetch("/api/e2ee/devices", { cache: "no-store" });
    if (response.ok) {
      const data = (await response.json()) as { devices?: { deviceId: string }[] };
      if (data.devices?.some((device) => device.deviceId === existing.deviceId)) {
        return { deviceId: existing.deviceId, publicKey: existing.publicKey, privateKey: existing.privateKey };
      }
    }
  }

  const keys = await generateDeviceKeys();
  const response = await fetch("/api/e2ee/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicKey: keys.publicKey, label: deviceLabel() }),
  });
  const data = (await response.json().catch(() => ({}))) as { deviceId?: string; error?: string };
  if (!response.ok || !data.deviceId) throw new Error(data.error ?? "register_failed");

  await writeStored({ key: userId, deviceId: data.deviceId, publicKey: keys.publicKey, privateKey: keys.privateKey });
  return { deviceId: data.deviceId, publicKey: keys.publicKey, privateKey: keys.privateKey };
}

export async function currentDeviceId(userId: string): Promise<string | null> {
  return (await readStored(userId))?.deviceId ?? null;
}

interface KeyRow {
  deviceId: string;
  userId: string;
  publicKey: string;
  revoked: boolean;
}

async function fetchKeys(query: string): Promise<KeyRow[]> {
  const response = await fetch(`/api/e2ee/keys?${query}`, { cache: "no-store" });
  if (!response.ok) throw new Error("keys_failed");
  return ((await response.json()) as { devices: KeyRow[] }).devices;
}

const senderKeyCache = new Map<string, string>();

async function prefetchSenderKeys(deviceIds: string[]): Promise<void> {
  const missing = [...new Set(deviceIds)].filter((id) => !senderKeyCache.has(id));
  for (let index = 0; index < missing.length; index += 20) {
    for (const device of await fetchKeys(`deviceIds=${missing.slice(index, index + 20).join(",")}`)) senderKeyCache.set(device.deviceId, device.publicKey);
  }
}

export type SendError = "peer_no_devices" | "unsupported" | string;

/** Metni şifreleyip gönderir. Hata kodu (sunucudan ya da yerel) `Error.message`'tadır. */
export async function sendEncrypted(params: { conversationId: string; myUserId: string; peerUserId: string; text: string }): Promise<void> {
  const me = await ensureDevice(params.myUserId);
  const [peerKeys, myKeys] = await Promise.all([fetchKeys(`userId=${params.peerUserId}`), fetchKeys(`userId=${params.myUserId}`)]);
  if (peerKeys.length === 0) throw new Error("peer_no_devices");

  const targets: TargetDevice[] = [...myKeys, ...peerKeys].map((device) => ({ deviceId: device.deviceId, publicKey: device.publicKey }));
  if (!targets.some((target) => target.deviceId === me.deviceId)) targets.push({ deviceId: me.deviceId, publicKey: me.publicKey });
  const ciphertext = await encryptMessage({ plaintext: params.text, conversationId: params.conversationId, sender: me, targets });

  const response = await fetch(`/api/conversations/${params.conversationId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ciphertext }),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? "send_failed");
  }
}

export interface ServerMessage {
  id: string;
  seq: number;
  senderId: string;
  ciphertext: string;
  createdAt: string;
}

export interface DecryptedMessage {
  id: string;
  seq: number;
  mine: boolean;
  /** null → bu cihaz çözemedi (ör. cihaz eklenmeden önce gönderilmiş). */
  text: string | null;
  createdAt: string;
}

export async function decryptMessages(rows: ServerMessage[], conversationId: string, myUserId: string, me: SendingDevice): Promise<DecryptedMessage[]> {
  const senderIds: string[] = [];
  for (const row of rows) {
    const parsed = parseEnvelope(row.ciphertext);
    if (parsed.ok) senderIds.push(parsed.envelope.s);
  }
  await prefetchSenderKeys(senderIds).catch(() => undefined);

  const out: DecryptedMessage[] = [];
  for (const row of rows) {
    const result = await decryptMessage({
      envelope: row.ciphertext,
      conversationId,
      me,
      senderPublicKey: async (deviceId) => senderKeyCache.get(deviceId) ?? null,
    });
    out.push({ id: row.id, seq: row.seq, mine: row.senderId === myUserId, text: result.ok ? result.plaintext : null, createdAt: row.createdAt });
  }
  return out;
}

/** İki tarafın güvenlik kodu (yüz yüze/başka kanaldan karşılaştırılır). */
export async function computeSafetyNumber(myUserId: string, peerUserId: string): Promise<string> {
  const [mine, theirs] = await Promise.all([fetchKeys(`userId=${myUserId}`), fetchKeys(`userId=${peerUserId}`)]);
  return safetyNumber(
    mine.map((device) => device.publicKey),
    theirs.map((device) => device.publicKey),
  );
}
