/**
 * Uçtan uca şifreli mesajlaşma — SÜRÜM 1 (saf; yalnızca tarayıcı/Node'un yerleşik WebCrypto'su, harici bağımlılık YOK).
 *
 * TASARIM (IETF HPKE "Auth" kipine yakın, anahtar sarmalamalı zarf):
 *  - Her cihazın uzun ömürlü bir X25519 anahtar çifti vardır; ÖZEL ANAHTAR çıkarılamaz (non-extractable) biçimde cihazda kalır.
 *  - Mesaj, rastgele bir içerik anahtarıyla (CEK) AES-256-GCM ile bir kez şifrelenir. CEK, alıcının HER cihazı ve gönderenin
 *    KENDİ cihazları için ayrı ayrı sarmalanır: anahtar = HKDF-SHA256( DH(geçici, hedef) || DH(gönderen, hedef) ),
 *    bağlam = geçici ‖ hedef ‖ gönderen açık anahtarları. İkinci DH, gönderenin özel anahtarını gerektirdiğinden
 *    GÖNDEREN KİMLİĞİNİ doğrular (sunucu başka biri adına mesaj üretemez).
 *  - Konuşma kimliği, gönderen cihaz ve zarf nonce'u AAD'ye bağlanır (zarf başka konuşmaya/gönderene taşınamaz).
 *
 * SINIRLAR (dürüstçe): ileri gizlilik (forward secrecy) ve ihlal sonrası iyileşme YOK — alıcının özel anahtarı ele geçerse o cihaza
 * gönderilmiş geçmiş mesajlar çözülebilir. Yeni cihaz, eklenmeden önceki mesajları çözemez. Anahtar doğrulaması "güvenlik kodu"
 * karşılaştırmasıyla yapılır; yapılmazsa kötü niyetli sunucu anahtar değiştirebilir (TOFU). Bu protokol bağımsız bir kriptografi
 * denetiminden GEÇMEMİŞTİR; ilkeller denetlenmiş yerleşik WebCrypto'dandır, birleşim ise bu dosyadadır. Zarf `v` alanı sürümlüdür:
 * ileride Signal/MLS tabanlı bir uygulamaya geçilebilir (bkz. docs/adr/0018).
 */
export const E2EE_VERSION = 1;
export const MAX_ENVELOPE_BYTES = 16 * 1024;
export const MAX_WRAPS = 12;

const LABEL = "serialanime-e2ee-v1";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const subtle = () => globalThis.crypto.subtle;
const random = (length: number) => globalThis.crypto.getRandomValues(new Uint8Array(length));

/** BufferSource olarak güvenle verilebilecek bağımsız bir ArrayBuffer kopyası (TS sürüm farklarından bağımsız). */
function buf(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function toB64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function fromB64(text: string): Uint8Array {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) out[index] = binary.charCodeAt(index);
  return out;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export interface GeneratedDeviceKeys {
  /** Ham 32 bayt, base64. Sunucuya gönderilir. */
  publicKey: string;
  /** Çıkarılamaz özel anahtar: yalnızca bu cihazda (IndexedDB) saklanır. */
  privateKey: CryptoKey;
}

export async function generateDeviceKeys(): Promise<GeneratedDeviceKeys> {
  const pair = (await subtle().generateKey({ name: "X25519" } as unknown as EcKeyGenParams, false, ["deriveBits"])) as CryptoKeyPair;
  const raw = new Uint8Array(await subtle().exportKey("raw", pair.publicKey));
  return { publicKey: toB64(raw), privateKey: pair.privateKey };
}

async function dh(privateKey: CryptoKey, publicRaw: Uint8Array): Promise<Uint8Array> {
  const publicKey = await subtle().importKey("raw", buf(publicRaw), { name: "X25519" }, true, []);
  const bits = await subtle().deriveBits({ name: "X25519", public: publicKey } as unknown as EcdhKeyDeriveParams, privateKey, 256);
  return new Uint8Array(bits);
}

async function deriveWrapKey(dhEphemeral: Uint8Array, dhStatic: Uint8Array, ephemeralPub: Uint8Array, targetPub: Uint8Array, senderPub: Uint8Array): Promise<CryptoKey> {
  const base = await subtle().importKey("raw", buf(concat(dhEphemeral, dhStatic)), "HKDF", false, ["deriveKey"]);
  const info = concat(encoder.encode(`${LABEL}|wrap|`), ephemeralPub, targetPub, senderPub);
  return subtle().deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: buf(new Uint8Array(32)), info: buf(info) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export interface Wrap {
  /** Geçici açık anahtar (32 bayt, base64). */
  e: string;
  /** Sarmalama IV'si (12 bayt, base64). */
  iv: string;
  /** Sarmalanmış CEK (32 + 16 etiket = 48 bayt, base64). */
  k: string;
}

export interface Envelope {
  v: 1;
  /** Gönderen cihaz kimliği. */
  s: string;
  /** Zarf nonce'u (16 bayt, base64): AAD'ye bağlanır. */
  n: string;
  iv: string;
  ct: string;
  /** Hedef cihaz kimliği → sarmalanmış CEK. */
  w: Record<string, Wrap>;
}

export interface TargetDevice {
  deviceId: string;
  publicKey: string;
}

export interface SendingDevice extends TargetDevice {
  privateKey: CryptoKey;
}

function contentAad(conversationId: string, senderDeviceId: string, nonce: string): Uint8Array {
  return encoder.encode(`${LABEL}|c|${conversationId}|${senderDeviceId}|${nonce}`);
}

/** Düz metni şifreler; `targets`: alıcının TÜM etkin cihazları + gönderenin kendi etkin cihazları (gönderenin geçmişi okuyabilmesi için). */
export async function encryptMessage(params: { plaintext: string; conversationId: string; sender: SendingDevice; targets: TargetDevice[] }): Promise<string> {
  const unique = new Map(params.targets.map((target) => [target.deviceId, target]));
  if (unique.size === 0 || unique.size > MAX_WRAPS) throw new Error("invalid_targets");

  const cekBytes = random(32);
  const nonce = toB64(random(16));
  const iv = random(12);
  const aad = contentAad(params.conversationId, params.sender.deviceId, nonce);

  const cek = await subtle().importKey("raw", buf(cekBytes), "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: buf(iv), additionalData: buf(aad) }, cek, buf(encoder.encode(params.plaintext))));

  const senderPub = fromB64(params.sender.publicKey);
  const wraps: Record<string, Wrap> = {};
  for (const target of unique.values()) {
    const targetPub = fromB64(target.publicKey);
    const ephemeral = (await subtle().generateKey({ name: "X25519" } as unknown as EcKeyGenParams, false, ["deriveBits"])) as CryptoKeyPair;
    const ephemeralPub = new Uint8Array(await subtle().exportKey("raw", ephemeral.publicKey));
    const wrapKey = await deriveWrapKey(await dh(ephemeral.privateKey, targetPub), await dh(params.sender.privateKey, targetPub), ephemeralPub, targetPub, senderPub);
    const wrapIv = random(12);
    const wrapped = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: buf(wrapIv), additionalData: buf(aad) }, wrapKey, buf(cekBytes)));
    wraps[target.deviceId] = { e: toB64(ephemeralPub), iv: toB64(wrapIv), k: toB64(wrapped) };
  }

  const envelope: Envelope = { v: 1, s: params.sender.deviceId, n: nonce, iv: toB64(iv), ct: toB64(ct), w: wraps };
  const text = JSON.stringify(envelope);
  if (encoder.encode(text).length > MAX_ENVELOPE_BYTES) throw new Error("envelope_too_large");
  return text;
}

function b64Length(value: unknown): number {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) return -1;
  try {
    return fromB64(value).length;
  } catch {
    return -1;
  }
}

export type ParsedEnvelope = { ok: true; envelope: Envelope } | { ok: false };

/** Zarfın BİÇİMİNİ doğrular (şifre çözmez). Sunucu da gönderim sırasında bunu kullanır. */
export function parseEnvelope(text: string): ParsedEnvelope {
  if (typeof text !== "string" || text.length === 0 || encoder.encode(text).length > MAX_ENVELOPE_BYTES) return { ok: false };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  if (typeof raw !== "object" || raw === null) return { ok: false };
  const value = raw as Record<string, unknown>;
  if (value.v !== 1 || typeof value.s !== "string" || value.s.length === 0 || value.s.length > 64) return { ok: false };
  if (b64Length(value.n) !== 16 || b64Length(value.iv) !== 12 || typeof value.ct !== "string" || b64Length(value.ct) < 16) return { ok: false };
  if (typeof value.w !== "object" || value.w === null) return { ok: false };

  const wraps = value.w as Record<string, unknown>;
  const ids = Object.keys(wraps);
  if (ids.length === 0 || ids.length > MAX_WRAPS) return { ok: false };
  for (const id of ids) {
    const wrap = wraps[id] as Record<string, unknown> | null;
    if (id.length > 64 || !wrap || typeof wrap !== "object") return { ok: false };
    if (b64Length(wrap.e) !== 32 || b64Length(wrap.iv) !== 12 || b64Length(wrap.k) !== 48) return { ok: false };
  }
  return { ok: true, envelope: value as unknown as Envelope };
}

export type DecryptFailure = "invalid" | "no_wrap" | "unknown_sender" | "failed";
export type DecryptResult = { ok: true; plaintext: string; senderDeviceId: string } | { ok: false; reason: DecryptFailure };

export async function decryptMessage(params: {
  envelope: string;
  conversationId: string;
  me: SendingDevice;
  /** Gönderen cihazın AÇIK anahtarı (sunucudaki cihaz kaydından; iptal edilmiş cihazlar için de). */
  senderPublicKey: (senderDeviceId: string) => Promise<string | null>;
}): Promise<DecryptResult> {
  const parsed = parseEnvelope(params.envelope);
  if (!parsed.ok) return { ok: false, reason: "invalid" };
  const { envelope } = parsed;

  const wrap = envelope.w[params.me.deviceId];
  if (!wrap) return { ok: false, reason: "no_wrap" };
  const senderPubB64 = await params.senderPublicKey(envelope.s);
  if (!senderPubB64) return { ok: false, reason: "unknown_sender" };

  try {
    const senderPub = fromB64(senderPubB64);
    const myPub = fromB64(params.me.publicKey);
    const ephemeralPub = fromB64(wrap.e);
    const wrapKey = await deriveWrapKey(await dh(params.me.privateKey, ephemeralPub), await dh(params.me.privateKey, senderPub), ephemeralPub, myPub, senderPub);
    const aad = contentAad(params.conversationId, envelope.s, envelope.n);
    const cekBytes = new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: buf(fromB64(wrap.iv)), additionalData: buf(aad) }, wrapKey, buf(fromB64(wrap.k))));
    const cek = await subtle().importKey("raw", buf(cekBytes), "AES-GCM", false, ["decrypt"]);
    const plain = await subtle().decrypt({ name: "AES-GCM", iv: buf(fromB64(envelope.iv)), additionalData: buf(aad) }, cek, buf(fromB64(envelope.ct)));
    return { ok: true, plaintext: decoder.decode(plain), senderDeviceId: envelope.s };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await subtle().digest("SHA-256", buf(bytes)));
}

/** İki kullanıcının cihaz anahtarlarından simetrik "güvenlik kodu" (30 hane, 5'erli gruplar). İki taraf aynı kodu görmelidir. */
export async function safetyNumber(myPublicKeys: string[], theirPublicKeys: string[]): Promise<string> {
  const fingerprint = async (keys: string[]) => toB64(await sha256(encoder.encode([...keys].sort().join("\n"))));
  const parts = [await fingerprint(myPublicKeys), await fingerprint(theirPublicKeys)].sort();
  const digest = await sha256(encoder.encode(`${LABEL}|safety|${parts.join("|")}`));
  const groups: string[] = [];
  for (let group = 0; group < 6; group++) {
    let value = 0;
    for (let index = 0; index < 5; index++) value = value * 256 + (digest[group * 5 + index] ?? 0);
    groups.push(String(value % 100000).padStart(5, "0"));
  }
  return groups.join(" ");
}
