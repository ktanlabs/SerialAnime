import { NextResponse } from "next/server";
import { ageBracketFromBirthDate } from "@serialanime/shared";
import { db, eq, schema } from "@serialanime/db";
import { auth } from "@/lib/auth/auth";

export const dynamic = "force-dynamic";

/**
 * 18+ içerik tercihini değiştirir. Yalnızca SUNUCUDA doğrulanmış yetişkinler açabilir;
 * 18 yaş altı hesaplarda istek reddedilir (istemci tarafı denetimi tek başına yeterli değildir).
 */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const enabled =
    typeof body === "object" && body !== null && "enabled" in body
      ? (body as { enabled: unknown }).enabled
      : undefined;
  if (typeof enabled !== "boolean") {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const [row] = await db
    .select({ birthDate: schema.user.birthDate })
    .from(schema.user)
    .where(eq(schema.user.id, session.user.id))
    .limit(1);

  if (!row || ageBracketFromBirthDate(row.birthDate) !== "adult") {
    // Kapatmak her zaman serbest; açmak yalnızca yetişkinlere.
    if (enabled) {
      return NextResponse.json({ error: "age_restricted" }, { status: 403 });
    }
  }

  await db
    .update(schema.user)
    .set({ adultContentEnabled: enabled })
    .where(eq(schema.user.id, session.user.id));

  return NextResponse.json({ ok: true, enabled });
}
