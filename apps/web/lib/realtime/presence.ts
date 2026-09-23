import "server-only";

/**
 * Sunucu tarafında bir kullanıcının çevrimiçi olup olmadığını Worker'a sorar. Realtime
 * yapılandırılmamışsa ya da Worker'a ulaşılamıyorsa SESSİZCE `null` döner — profil sayfası bu
 * durumda yeşil noktayı hiç göstermez (kırık bir gösterge yerine hiç göstermemek tercih edilir).
 */
export async function getPresence(userId: string): Promise<boolean | null> {
  const base = process.env.REALTIME_BASE_URL;
  if (!base) return null;

  try {
    const response = await fetch(`${base}/presence/${encodeURIComponent(userId)}/status`, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { online?: boolean };
    return Boolean(data.online);
  } catch {
    return null;
  }
}
