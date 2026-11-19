/**
 * TV ↔ telefon eşleştirme sözleşmesi (Modül 21).
 *
 * QR içeriği ASLA doğrudan çalıştırılmaz: yalnızca aynı origin'deki `/esle/<secret>` adresi kabul
 * edilir. Böylece kullanıcıya ait olmayan bir QR okutulsa bile oturum başka bir siteye aktarılmaz.
 */

/** TV'de gösterilen 6 haneli kodun uzunluğu. */
export const PAIRING_CODE_LENGTH = 6;

/** `/esle/` yolundaki anahtar: base64url, 24 bayt (32 karakter). Sınırlar biraz geniştir. */
const PAIRING_PATH_RE = /^\/esle\/([A-Za-z0-9_-]{20,100})\/?$/;

export interface PairingTarget {
  secret: string;
  url: string;
}

/**
 * QR metnini aynı origin'deki eşleştirme adresine çevirir. Göreli metin (`/esle/abc…`) de kabul
 * edilir; farklı origin, farklı yol, sorgu ve kimlik bilgisi taşıyan adresler reddedilir.
 */
export function parsePairingTarget(raw: string, origin: string): PairingTarget | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;

  let base: URL;
  try {
    base = new URL(origin);
  } catch {
    return null;
  }

  let url: URL;
  try {
    url = new URL(trimmed, base);
  } catch {
    return null;
  }

  if (url.origin !== base.origin) return null;
  if (url.username || url.password) return null;

  const match = PAIRING_PATH_RE.exec(url.pathname);
  const secret = match?.[1];
  if (!secret) return null;

  return { secret, url: `${url.origin}/esle/${secret}` };
}

/** Kullanıcının yazdığı kodu sadeleştirir: boşluklar atılır, yalnızca tam 6 rakam kabul edilir. */
export function normalizePairingCode(input: string): string | null {
  const code = input.replace(/\s+/g, "");
  return new RegExp(`^\\d{${PAIRING_CODE_LENGTH}}$`).test(code) ? code : null;
}
