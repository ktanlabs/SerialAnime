import { decryptMessage, encryptMessage, generateDeviceKeys, parseEnvelope, safetyNumber, type SendingDevice, type TargetDevice } from "@serialanime/shared";

/**
 * İSTEMCİ tarafı şifreli mesajlaşma yardımcıları (yalnızca tarayıcıda çalışır). Özel anahtar çıkarılamaz bir `CryptoKey` olarak
 * IndexedDB'de durur ve sunucuya asla gönderilmez. Kriptografi `@serialanime/shared` içindeki `e2ee-v1`'dedir (ADR 0018).
 *
 * ANAHTAR YAŞAM DÖNGÜSÜ (hataların kök nedeni burada):
 *  - Cihaz kaydı tek uçuşludur: aynı anda açılan iki sekme/iki bileşen YENİ anahtar üretmez.
 *  - Sunucuya ulaşılamadığında anahtar YENİDEN ÜRETİLMEZ; yereldeki anahtar kullanılır. Eski davranış her
 *    ağ hatasında yeni cihaz kaydettiği için 5 cihaz sınırına takılıp kalıcı "anahtar hazırlanamadı" hatası veriyordu.
 *  - Sunucu kaydı kaybolmuşsa aynı AÇIK anahtar yeniden kaydedilir (kimlik anahtarı sunucuda idempotenttir).
 *  - Cihaz sınırı doluysa en eski cihaz iptal edilip bir kez yeniden denenir; kullanıcı kilitli kalmaz.
 */
const DB_NAME = "serialanime-e2ee";
const STORE = "devices";

interface StoredDevice {
  key: string; // userId
  deviceId: string;
  publicKey: string;
  privateKey: CryptoKey;
}

export type E2eeErrorCode =
  | "unsupported"
  | "storage_blocked"
  | "auth"
  | "network"
  | "too_many_devices"
  | "register_failed";

export class E2eeError extends Error {
  readonly code: E2eeErrorCode;

  constructor(code: E2eeErrorCode) {
    super(code);
    this.name = "E2eeError";
    this.code = code;
  }
}

/** Kullanıcıya gösterilecek açıklama: teknik kodu eyleme dönüştürür. */
export function describeE2eeError(cause: unknown): string {
  const code = cause instanceof E2eeError ? cause.code : null;
  switch (code) {
    case "unsupported":
      return "Bu tarayıcı şifreli mesajlaşmanın gerektirdiği kriptografiyi desteklemiyor. Güncel Chrome, Edge, Firefox veya Safari kullan.";
    case "storage_blocked":
      return "Tarayıcı cihaz anahtarını saklamaya izin vermedi. Gizli sekme yerine normal pencerede açmayı ve site verilerine izin vermeyi dene.";
    case "auth":
      return "Oturumun sona ermiş görünüyor. Sayfayı yenileyip yeniden giriş yap.";
    case "network":
      return "Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.";
    case "too_many_devices":
      return "Cihaz sınırına ulaşıldı. Ayarlar → Güvenlik → Şifreli mesaj cihazları bölümünden kullanmadığın bir cihazı kaldırıp tekrar dene.";
    default:
      return "Şifreleme anahtarı hazırlanamadı. Tekrar deneyin; sorun sürerse sayfayı yenileyin.";
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new E2eeError("storage_blocked"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new E2eeError("storage_blocked"));
    request.onblocked = () => reject(new E2eeError("storage_blocked"));
  });
}

/**
 * Kalıcı depolama engellenmiş olabilir (gizli sekme, üçüncü taraf iframe, katı
 * çerez politikası). Bu durumda anahtar üretimini durdurmak yerine oturum
 * belleğine düşülür: mesajlar bu sekme açık kaldığı sürece çalışır.
 */
const memoryStore = new Map<string, StoredDevice>();
let storageBlocked = false;

export function isStorageBlocked(): boolean {
  return storageBlocked;
}

async function readStored(userId: string): Promise<StoredDevice | undefined> {
  if (!storageBlocked) {
    try {
      const db = await openDb();
      return await new Promise<StoredDevice | undefined>((resolve, reject) => {
        const request = db.transaction(STORE, "readonly").objectStore(STORE).get(userId);
        request.onsuccess = () => resolve(request.result as StoredDevice | undefined);
        request.onerror = () => reject(new E2eeError("storage_blocked"));
      });
    } catch {
      storageBlocked = true;
    }
  }
  return memoryStore.get(userId);
}

async function writeStored(record: StoredDevice): Promise<void> {
  memoryStore.set(record.key, record);
  if (storageBlocked) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new E2eeError("storage_blocked"));
      transaction.onabort = () => reject(new E2eeError("storage_blocked"));
    });
  } catch {
    storageBlocked = true;
  }
}

async function deleteStored(userId: string): Promise<void> {
  memoryStore.delete(userId);
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).delete(userId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => resolve();
    });
  } catch {
    /* depolama kapalıysa silinecek bir şey de yoktur */
  }
}

export function isE2eeSupported(): boolean {
  return (
    typeof crypto !== "undefined" &&
    Boolean(crypto.subtle) &&
    typeof crypto.subtle.generateKey === "function"
  );
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Tarayıcı";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

/** Ağ isteği: oturum kapalıysa `auth`, bağlantı yoksa `network` hatası döner. */
async function request<T>(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T | null }> {
  let response: Response;
  try {
    response = await fetch(url, {
      cache: "no-store",
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(12_000),
    });
  } catch {
    throw new E2eeError("network");
  }
  if (response.status === 401) throw new E2eeError("auth");
  const data = (await response.json().catch(() => null)) as T | null;
  return { ok: response.ok, status: response.status, data };
}

interface DeviceRow {
  deviceId: string;
  label?: string | null;
  createdAt?: string;
}

async function listMyDevices(): Promise<DeviceRow[]> {
  const result = await request<{ devices?: DeviceRow[] }>("/api/e2ee/devices");
  if (!result.ok) throw new E2eeError("register_failed");
  return result.data?.devices ?? [];
}

/**
 * Açık anahtarı kaydeder. 409 → cihaz sınırı; sunucu aynı anahtarı zaten tanıyorsa
 * (idempotent) mevcut cihaz kimliğini döndürür.
 */
async function registerPublicKey(publicKey: string): Promise<{ ok: true; deviceId: string } | { ok: false; error: "too_many_devices" }> {
  const result = await request<{ deviceId?: string; error?: string }>("/api/e2ee/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicKey, label: deviceLabel() }),
  });
  if (result.status === 409) return { ok: false, error: "too_many_devices" };
  if (!result.ok) throw new E2eeError("register_failed");
  const deviceId = result.data?.deviceId;
  if (!deviceId) throw new E2eeError("register_failed");
  return { ok: true, deviceId };
}

/** Cihaz sınırı dolduğunda en eski (en uzun süredir görülmeyen) cihazı iptal eder. */
async function revokeOldestDevice(devices: DeviceRow[]): Promise<boolean> {
  if (devices.length === 0) return false;
  const oldest = [...devices].sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))[0];
  if (!oldest) return false;
  const result = await request<{ ok?: boolean }>(`/api/e2ee/devices/${oldest.deviceId}`, { method: "DELETE" });
  return result.ok;
}

/** İki sekme aynı anda anahtar üretmesin: Web Locks varsa kullanılır, yoksa yalnızca bellek içi tek uçuş yeter. */
async function withCrossTabLock<T>(userId: string, task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks?.request) return task();
  return locks.request(`serialanime-e2ee-${userId}`, { mode: "exclusive" }, task) as Promise<T>;
}

async function ensureDeviceInner(userId: string): Promise<SendingDevice> {
  if (!isE2eeSupported()) throw new E2eeError("unsupported");

  let existing: StoredDevice | undefined;
  try {
    existing = await readStored(userId);
  } catch (cause) {
    throw cause instanceof E2eeError ? cause : new E2eeError("storage_blocked");
  }

  let serverDevices: DeviceRow[] | null = null;
  try {
    serverDevices = await listMyDevices();
  } catch (cause) {
    // Sunucu geçici olarak erişilemezse yereldeki anahtar YETERLİDİR: yeni anahtar üretmek cihaz sınırını doldurur.
    if (existing && cause instanceof E2eeError && cause.code === "network") {
      return { deviceId: existing.deviceId, publicKey: existing.publicKey, privateKey: existing.privateKey };
    }
    throw cause;
  }

  if (existing) {
    // Sunucu bu cihazı tanıyorsa hiçbir şey yapma.
    if (serverDevices.some((device) => device.deviceId === existing.deviceId)) {
      return { deviceId: existing.deviceId, publicKey: existing.publicKey, privateKey: existing.privateKey };
    }
    // Sunucu kaydı kaybolmuş: özel anahtar duruyor, aynı açık anahtarı yeniden kaydet (yeni cihaz açma).
    const reRegistered = await registerPublicKey(existing.publicKey);
    if (reRegistered.ok) {
      await writeStored({ ...existing, deviceId: reRegistered.deviceId });
      return { deviceId: reRegistered.deviceId, publicKey: existing.publicKey, privateKey: existing.privateKey };
    }
    // Sınır dolu: en eski cihazı bırak, aynı anahtarla tekrar dene.
    if (await revokeOldestDevice(serverDevices)) {
      const retry = await registerPublicKey(existing.publicKey);
      if (retry.ok) {
        await writeStored({ ...existing, deviceId: retry.deviceId });
        return { deviceId: retry.deviceId, publicKey: existing.publicKey, privateKey: existing.privateKey };
      }
    }
    throw new E2eeError("too_many_devices");
  }

  let keys;
  try {
    keys = await generateDeviceKeys();
  } catch {
    throw new E2eeError("unsupported");
  }

  let registered = await registerPublicKey(keys.publicKey);
  if (!registered.ok) {
    if (await revokeOldestDevice(serverDevices)) {
      registered = await registerPublicKey(keys.publicKey);
    }
  }
  if (!registered.ok) throw new E2eeError("too_many_devices");

  try {
    await writeStored({ key: userId, deviceId: registered.deviceId, publicKey: keys.publicKey, privateKey: keys.privateKey });
  } catch (cause) {
    // Anahtar saklanamıyorsa sunucudaki kayıt da bırakılmamalı; yoksa her denemede yeni cihaz birikir.
    await request(`/api/e2ee/devices/${registered.deviceId}`, { method: "DELETE" }).catch(() => undefined);
    throw cause;
  }

  return { deviceId: registered.deviceId, publicKey: keys.publicKey, privateKey: keys.privateKey };
}

const inFlight = new Map<string, Promise<SendingDevice>>();

/** Bu tarayıcının cihaz anahtarı: aynı kullanıcı için eşzamanlı çağrılar tek isteğe birleşir. */
export function ensureDevice(userId: string): Promise<SendingDevice> {
  const running = inFlight.get(userId);
  if (running) return running;
  const task = withCrossTabLock(userId, () => ensureDeviceInner(userId)).finally(() => {
    inFlight.delete(userId);
  });
  inFlight.set(userId, task);
  return task;
}

/** Yerel anahtarı unutur. Bir sonraki `ensureDevice` çağrısı yeni bir cihaz kaydı oluşturur. */
export async function forgetLocalDevice(userId: string): Promise<void> {
  inFlight.delete(userId);
  await deleteStored(userId);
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
  const result = await request<{ devices?: KeyRow[] }>(`/api/e2ee/keys?${query}`);
  if (!result.ok) throw new Error("keys_failed");
  return result.data?.devices ?? [];
}

const senderKeyCache = new Map<string, string>();

async function prefetchSenderKeys(deviceIds: string[]): Promise<void> {
  const missing = [...new Set(deviceIds)].filter((id) => !senderKeyCache.has(id));
  for (let index = 0; index < missing.length; index += 20) {
    for (const device of await fetchKeys(`deviceIds=${missing.slice(index, index + 20).join(",")}`)) {
      senderKeyCache.set(device.deviceId, device.publicKey);
    }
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
