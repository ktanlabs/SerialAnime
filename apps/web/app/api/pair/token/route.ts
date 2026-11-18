import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import { takeApprovedPairing } from "@/lib/auth/pairing";
import { readJsonObject } from "@/lib/core/http";

export const dynamic = "force-dynamic";

/**
 * Native TV istemcisi için eşleştirme sonucu.
 *
 * Web'de onaylanan eşleştirme, TV'ye httpOnly oturum çerezi yazar (`/api/pair/status`). Native
 * istemci çerez taşıyamadığı için aynı oturum `Authorization: Bearer …` ile taşınır. Bu uç,
 * onaylanmış eşleştirmedeki çerezi oturum anahtarına çevirir ve kaydı tek kullanımlık olarak
 * tüketir: anahtar yalnızca bir kez verilir, ikinci istekte eşleştirme bulunamaz.
 *
 * Gövde: `{ secret }` — yanıt: `{ status: "approved", token }` | `{ status: "pending" }`.
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const secret = typeof body?.secret === "string" ? body.secret.trim() : "";
  if (!secret) {
    return NextResponse.json(
      { status: "expired" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const cookie = await takeApprovedPairing(secret).catch(() => null);
  if (!cookie) {
    return NextResponse.json({ status: "pending" }, { headers: { "Cache-Control": "no-store" } });
  }

  // Onaylayan telefondan gelen oturum çerezi doğrulanır.
  const headers = new Headers();
  headers.set("cookie", `${cookie.name}=${cookie.value}`);
  const session = await auth.api.getSession({ headers }).catch(() => null);
  if (!session) {
    return NextResponse.json({ status: "expired" }, { headers: { "Cache-Control": "no-store" } });
  }

  let token = (session.session as { token?: string } | undefined)?.token ?? null;

  /*
   * Oturum nesnesi anahtarı her sürümde taşımıyor. O durumda imzalı çerez değerinden anahtar
   * çıkarılır ve bearer olarak DOĞRULANIR — doğrulanmayan bir değer asla istemciye verilmez.
   */
  if (!token) {
    const dot = cookie.value.lastIndexOf(".");
    const candidate = dot > 0 ? cookie.value.slice(0, dot) : cookie.value;
    if (candidate) {
      const bearerHeaders = new Headers();
      bearerHeaders.set("authorization", `Bearer ${candidate}`);
      const verified = await auth.api.getSession({ headers: bearerHeaders }).catch(() => null);
      if (verified?.session) token = candidate;
    }
  }

  if (!token) {
    return NextResponse.json({ status: "expired" }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    { status: "approved", token },
    { headers: { "Cache-Control": "no-store", Vary: "Authorization" } },
  );
}
