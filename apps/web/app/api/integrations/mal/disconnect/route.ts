import { jsonError, jsonOk } from "@/lib/core/http";
import { removeMalLink } from "@/lib/integrations/mal-account";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  await removeMalLink(user.id);
  return jsonOk({ ok: true });
}
