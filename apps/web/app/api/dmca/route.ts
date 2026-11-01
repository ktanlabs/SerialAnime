import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { submitDmcaRequest } from "@/lib/moderation/dmca";

export const dynamic = "force-dynamic";

const STRING_FIELDS = ["complainantName", "complainantEmail", "copyrightedWork", "infringingLocation", "signature"] as const;

export async function POST(request: Request) {
  const body = await readJsonObject(request);
  if (!body) return jsonError("invalid_body", 400);

  for (const field of STRING_FIELDS) {
    if (typeof body[field] !== "string") return jsonError("invalid_body", 400);
  }
  if (typeof body.goodFaithStatement !== "boolean" || typeof body.accuracyStatement !== "boolean") {
    return jsonError("invalid_body", 400);
  }

  const result = await submitDmcaRequest({
    complainantName: body.complainantName as string,
    complainantEmail: body.complainantEmail as string,
    copyrightedWork: body.copyrightedWork as string,
    infringingLocation: body.infringingLocation as string,
    goodFaithStatement: body.goodFaithStatement,
    accuracyStatement: body.accuracyStatement,
    signature: body.signature as string,
  });

  if (!result.ok) {
    if (result.error === "rate_limited") return jsonError("rate_limited", 429);
    return jsonError(result.field ?? "invalid_form", 400);
  }
  return jsonOk({ ok: true, id: result.id }, 201);
}

