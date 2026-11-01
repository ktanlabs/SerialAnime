import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { setWrappedPublic } from "@/lib/engagement/wrapped";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.public !== "boolean") return jsonError("invalid_body", 400);

  await setWrappedPublic(user.id, body.public);
  return jsonOk({ public: body.public });
}
