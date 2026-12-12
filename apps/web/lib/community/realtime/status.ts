import "server-only";

export type RealtimeStatus = "disabled" | "online" | "offline";

/**
 * Gerçek zamanlı servisin durumu. Yapılandırılmamışsa (env yoksa) "disabled";
 * yapılandırılmışsa Worker'a kısa bir istek atıp erişilebilirliği ölçer.
 */
export async function getRealtimeStatus(): Promise<RealtimeStatus> {
  const base = process.env.REALTIME_BASE_URL?.trim();
  const secret = process.env.REALTIME_TOKEN_SECRET?.trim();
  if (!base || !secret) return "disabled";

  try {
    const response = await fetch(base, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    // Herhangi bir HTTP yanıtı (404 dahil) erişilebilirlik kanıtıdır.
    return response ? "online" : "offline";
  } catch {
    return "offline";
  }
}