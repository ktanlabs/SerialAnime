import { sessionUserFromHeaders } from "@/lib/auth/viewer";
import { listActiveDevices, registerDevice } from "@/lib/community/messaging";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/** Kendi etkin cihazların. */
export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  return jsonOk({ devices: (await listActiveDevices(user.id)).map(({ deviceId, label, createdAt }) => ({ deviceId, label, createdAt })) });
}

/** `{ publicKey, label? }` — bu cihazın AÇIK anahtarını kaydeder (özel anahtar cihazda kalır). */
export async function POST(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);
  const body = await readJsonObject(request);
  if (!body || typeof body.publicKey !== "string") return jsonError("invalid_body", 400);

  const result = await registerDevice(user.id, body.publicKey, typeof body.label === "string" ? body.label : null);
  if (!result.ok) return jsonError(result.error, result.error === "too_many_devices" ? 409 : 400);
  return jsonOk({ deviceId: result.deviceId }, 201);
}
