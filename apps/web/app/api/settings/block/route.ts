import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { findProfileByUsername, setBlock } from "@/lib/community/social";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.username !== "string" || typeof body.blocked !== "boolean") {
    return jsonError("invalid_body", 400);
  }

  const target = await findProfileByUsername(body.username);
  if (!target || target.id === user.id) return jsonError("not_found", 404);

  await setBlock(user.id, target.id, body.blocked);
  return jsonOk({ blocked: body.blocked });
}
