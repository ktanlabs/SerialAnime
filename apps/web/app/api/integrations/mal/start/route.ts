import { type NextRequest, NextResponse } from "next/server";
import { buildAuthorizeUrl, generateCodeVerifier, generateState } from "@/lib/integrations/mal";
import { SITE_URL } from "@/lib/core/site";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

const COOKIE_MAX_AGE = 600; // 10 dakika — bu sürede akış tamamlanmazsa yeniden başlanır.

export async function GET(request: NextRequest) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return NextResponse.redirect(new URL("/giris", SITE_URL));

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const redirectUri = `${SITE_URL}/api/integrations/mal/callback`;

  let authorizeUrl: string;
  try {
    authorizeUrl = buildAuthorizeUrl({ state, codeVerifier, redirectUri });
  } catch {
    return NextResponse.redirect(new URL("/ayarlar?mal=yapilandirilmadi", SITE_URL));
  }

  const response = NextResponse.redirect(authorizeUrl);
  const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, maxAge: COOKIE_MAX_AGE, path: "/api/integrations/mal" };
  response.cookies.set("mal_oauth_state", state, cookieOptions);
  response.cookies.set("mal_oauth_verifier", codeVerifier, cookieOptions);
  return response;
}
