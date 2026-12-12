import { NextRequest, NextResponse } from "next/server";
import { verifyMobileHandoffToken } from "@/lib/auth/mobile-handoff";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "missing_code" }, { status: 400 });
  }
  const result = verifyMobileHandoffToken(code);
  if (!result) {
    return NextResponse.json({ error: "invalid_code" }, { status: 401 });
  }

  const forwardedProto = request.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    request.nextUrl.protocol === "https:" ||
    process.env.NODE_ENV === "production";
  const cookieName = isHttps
    ? "__Secure-better-auth.session_token"
    : "better-auth.session_token";

  const response = NextResponse.json({ ok: true });
  response.cookies.set(cookieName, result.sessionToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}