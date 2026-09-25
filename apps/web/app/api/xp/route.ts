import { levelFromXp } from "@ktanime/shared";
import { getBalance } from "@/lib/gamification";
import { jsonError, jsonOk } from "@/lib/http";
import { sessionUserFromHeaders } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return jsonError("unauthorized", 401);

  const balance = await getBalance(user.id);
  return jsonOk({ ...levelFromXp(balance.totalXp), credits: balance.credits });
}
