import { NextResponse } from "next/server";
import { readJsonObject } from "@/lib/core/http";
import { getPairing, takeApprovedPairing } from "@/lib/auth/pairing";

export const dynamic = "force-dynamic";

/**
 * TV'nin yoklaması. Onay geldiyse oturum çerezi bu yanıtla TV'ye yazılır ve kayıt silinir.
 * Gövde: `{ secret }`
 */
export async function POST(request: Request) {
  const body = await readJsonObject(request);
  const secret = typeof body?.secret === "string" ? body.secret.trim() : "";
  if (!secret) return NextResponse.json({ status: "expired" }, { status: 400, headers: { "Cache-Control": "no-store" } });

  const pairing = await getPairing(secret).catch(() => null);
  if (!pairing || pairing.expiresAt.getTime() <= Date.now()) {
    return NextResponse.json({ status: "expired" }, { headers: { "Cache-Control": "no-store" } });
  }
  if (pairing.status !== "approved") {
    return NextResponse.json({ status: "pending" }, { headers: { "Cache-Control": "no-store" } });
  }

  const cookie = await takeApprovedPairing(secret).catch(() => null);
  if (!cookie) {
    return NextResponse.json({ status: "pending" }, { headers: { "Cache-Control": "no-store" } });
  }

  const response = NextResponse.json({ status: "approved" }, { headers: { "Cache-Control": "no-store" } });
  // Better Auth oturum çerezi: adı ve değeri onaylayan cihazdan geldi. TV artık gerçek oturuma sahip.
  // `__Secure-` önekli çerez HTTPS ister; proxy arkasında protokol başlıktan okunur.
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const https =
    forwardedProto === "https" || new URL(request.url).protocol === "https:" || process.env.NODE_ENV === "production";
  response.cookies.set({
    name: cookie.name,
    value: cookie.value,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: https || cookie.name.startsWith("__Secure-"),
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
