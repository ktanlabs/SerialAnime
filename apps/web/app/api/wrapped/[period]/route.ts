import { getOrComputeWrapped } from "@/lib/engagement/wrapped";
import { jsonError, jsonOk } from "@/lib/core/http";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const PERIOD_RE = /^\d{4}-\d{2}$/;

interface Context {
  params: Promise<{ period: string }>;
}

export async function GET(request: Request, context: Context) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const { period } = await context.params;
  if (!PERIOD_RE.test(period)) return jsonError("invalid_period", 400);

  const summary = await getOrComputeWrapped(user.id, period);
  return jsonOk({ summary });
}
