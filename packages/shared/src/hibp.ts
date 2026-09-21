/**
 * Have I Been Pwned "Pwned Passwords" — k-anonymity aralık sorgusu.
 * Şifrenin SHA-1 özetinin yalnızca ilk 5 hanesi ağa çıkar; şifre ve tam özet asla gönderilmez.
 * Sunucu tarafı zorlaması Better Auth `haveIBeenPwned` eklentisindedir; bu dosya kayıt ekranındaki
 * CANLI geri bildirim içindir.
 */

export async function sha1Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export function splitPwnedHash(hash: string): { prefix: string; suffix: string } {
  const upper = hash.toUpperCase();
  return { prefix: upper.slice(0, 5), suffix: upper.slice(5) };
}

/** `SUFFIX:SAYI` satırlarından ilgili son eki bulur. Dolgu (padding) satırları 0 sayar. */
export function countInRange(rangeText: string, suffix: string): number {
  const target = suffix.toUpperCase();
  for (const line of rangeText.split(/\r?\n/)) {
    const [candidate, count] = line.trim().split(":");
    if (candidate === target) return Number(count ?? 0) || 0;
  }
  return 0;
}

type FetchLike = (input: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  text: () => Promise<string>;
}>;

/**
 * Şifrenin bilinen sızıntılarda kaç kez göründüğünü döndürür.
 * Ağ hatasında `null` döner (arayüz "kontrol edilemedi" der, kaydı engellemez; sunucu yine kontrol eder).
 */
export async function pwnedCount(
  password: string,
  options: { fetchFn?: FetchLike; signal?: AbortSignal } = {},
): Promise<number | null> {
  try {
    const { prefix, suffix } = splitPwnedHash(await sha1Hex(password));
    const fetchFn: FetchLike = options.fetchFn ?? ((url, init) => fetch(url, init));
    const response = await fetchFn(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: options.signal,
    });
    if (!response.ok) return null;
    return countInRange(await response.text(), suffix);
  } catch {
    return null;
  }
}
