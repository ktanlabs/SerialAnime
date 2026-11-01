import { isReleaseChannel } from "@serialanime/shared";
import { jsonError, jsonOk, readJsonObject } from "@/lib/core/http";
import { publishRelease } from "@/lib/system/releases";
import { requirePermission } from "@/lib/auth/require-permission";

export const dynamic = "force-dynamic";

const KINDS = ["patch", "minor", "major"] as const;
type Kind = (typeof KINDS)[number];
const ERROR_STATUS: Record<string, number> = {
  not_production: 409,
  build_unknown: 409,
  version_conflict: 409,
  notes_too_many: 400,
  notes_too_long: 400,
};

/** `{ kind: "patch"|"minor"|"major", channel: "alpha"|"beta"|"stable", notes: string[] }` */
export async function POST(request: Request) {
  const check = await requirePermission(request, "releases.publish");
  if (!check.ok) return check.response;

  const body = await readJsonObject(request);
  if (
    !body ||
    !(KINDS as readonly unknown[]).includes(body.kind) ||
    !isReleaseChannel(body.channel) ||
    !Array.isArray(body.notes) ||
    !body.notes.every((note) => typeof note === "string")
  ) {
    return jsonError("invalid_body", 400);
  }

  const result = await publishRelease({
    publishedBy: check.user.id,
    kind: body.kind as Kind,
    channel: body.channel,
    notes: body.notes as string[],
  });
  if (!result.ok) return jsonError(result.error, ERROR_STATUS[result.error] ?? 400);
  return jsonOk({ release: result.release }, 201);
}
