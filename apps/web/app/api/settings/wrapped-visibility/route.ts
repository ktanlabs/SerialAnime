import { jsonError, jsonOk, readJsonObject } from "@/lib/http";
import { setWrappedPublic } from "@/lib/wrapped";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const body = await readJsonObject(request);
  if (!body || typeof body.public !== "boolean") return jsonError("invalid_body", 400);

  await setWrappedPublic(user.id, body.public);
  return jsonOk({ public: body.public });
}
