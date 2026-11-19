import { buildAccountExport } from "@/lib/account/export";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { jsonError } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * `GET /api/account/export` — kullanıcının kendi verisini JSON dosyası olarak indirir.
 * Yanıt kişiseldir: hiçbir ara katman önbelleğine girmemeli (`private, no-store`).
 */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const data = await buildAccountExport(user.id).catch(() => null);
  if (!data) return jsonError("export_failed", 500);

  const stamp = data.exportedAt.slice(0, 10);
  const name = (user.username ?? user.id).replace(/[^a-zA-Z0-9._-]/g, "");
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="serialanime-${name}-${stamp}.json"`,
      "Cache-Control": "private, no-store",
      Vary: "Cookie, Authorization",
    },
  });
}
