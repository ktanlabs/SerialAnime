import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Mesaj içeriğinin sunucu tarafı şifrelemesi (durağan veri şifrelemesi).
 *
 * ÖNCEKİ DURUM: Her cihaz kendi anahtar çiftini üretiyor, kullanıcı cihaz sınırına takılıyor ve
 * anahtar hazırlanamadığında sohbet tamamen kilitleniyordu. Bu, kullanıcıdan hiçbir şey istemeyen
 * bir modelle değiştirildi: metin istemciden HTTPS ile gelir, sunucuda AES-256-GCM ile şifrelenip
 * veritabanına yazılır, yalnızca konuşmanın taraflarına çözülerek döner. Böylece veritabanı sızsa
 * bile mesajlar okunamaz; kullanıcı anahtar üretmez, cihaz kaydı yapmaz, cihaz sınırı yoktur.
 *
 * Anahtar sırası:
 *   1. `MESSAGE_ENCRYPTION_KEY` (base64/hex, en az 32 bayt) — önerilen.
 *   2. `BETTER_AUTH_SECRET`'tan türetilmiş anahtar — ek değişken tanımlamak istemeyen kurulumlar için.
 *
 * Biçim: `v1.<iv>.<tag>.<ciphertext>` (her parça base64url). Sürüm öneki, ileride anahtar
 * döndürmeye (rotation) izin verir.
 */

const VERSION = "v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function keyMaterial(): Buffer | null {
  const raw = process.env.MESSAGE_ENCRYPTION_KEY?.trim();
  if (raw) {
    // base64 ya da hex kabul edilir; 32 bayttan kısa değer reddedilir.
    const decoded = /^[0-9a-fA-F]{64}$/.test(raw)
      ? Buffer.from(raw, "hex")
      : Buffer.from(raw, "base64");
    if (decoded.length >= 32) return decoded;
  }
  const fallback = process.env.BETTER_AUTH_SECRET?.trim();
  if (fallback) return createHash("sha256").update(`serialanime:messages:${fallback}`).digest();
  return null;
}

function encryptionKey(): Buffer {
  const material = keyMaterial();
  if (!material) {
    throw new Error("MESSAGE_ENCRYPTION_KEY ya da BETTER_AUTH_SECRET tanımlı olmalı.");
  }
  // AES-256: her zaman 32 bayt.
  return material.length === 32 ? material : createHash("sha256").update(material).digest();
}

export function isMessageEncryptionConfigured(): boolean {
  return keyMaterial() !== null;
}

/** Düz metni saklanabilir şifreli metne çevirir. */
export function encryptMessageText(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv, { authTagLength: TAG_BYTES });
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

/**
 * Şifreli metni çözer. Çözülemezse (eski/bozuk kayıt, anahtar değişmiş) `null` döner: sohbet
 * kitlenmez, yalnızca o mesaj \"okunamadı\" olarak gösterilir.
 */
export function decryptMessageText(stored: string): string | null {
  const parts = stored.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) return null;
  const [, ivPart, tagPart, bodyPart] = parts;
  if (!ivPart || !tagPart || !bodyPart) return null;
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(ivPart, "base64url"),
      {
        authTagLength: TAG_BYTES,
      },
    );
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(bodyPart, "base64url")),
      decipher.final(),
    ]);
    return plaintext.toString("utf8");
  } catch {
    return null;
  }
}
