import { type NextRequest, NextResponse } from "next/server";
import { exchangeCodeForToken, fetchMalProfile } from "@/lib/integrations/mal";
import { saveMalLink } from "@/lib/integrations/mal-account";
import { SITE_URL } from "@/lib/core/site";
import { sessionUserFromHeaders } from "@/lib/auth/viewer";

export const dynamic = "force-dynamic";

function redirectWithStatus(status: string) {
  return NextResponse.redirect(new URL(`/ayarlar?mal=${status}`, SITE_URL));
}

export async function GET(request: NextRequest) {
  const user = await sessionUserFromHeaders(request.headers);
  if (!user) return NextResponse.redirect(new URL("/giris", SITE_URL));

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const cookieState = request.cookies.get("mal_oauth_state")?.value;
  const cookieVerifier = request.cookies.get("mal_oauth_verifier")?.value;

  const clearCookies = (response: NextResponse) => {
    response.cookies.delete({ name: "mal_oauth_state", path: "/api/integrations/mal" });
    response.cookies.delete({ name: "mal_oauth_verifier", path: "/api/integrations/mal" });
    return response;
  };

  if (!code || !state || !cookieState || !cookieVerifier || state !== cookieState) {
    return clearCookies(redirectWithStatus("hata"));
  }

  const redirectUri = `${SITE_URL}/api/integrations/mal/callback`;
  const tokenResult = await exchangeCodeForToken({ code, codeVerifier: cookieVerifier, redirectUri });
  if (!tokenResult.ok) return clearCookies(redirectWithStatus("hata"));

  const profile = await fetchMalProfile(tokenResult.value.access_token);
  if (!profile) return clearCookies(redirectWithStatus("hata"));

  await saveMalLink({
    userId: user.id,
    malUserId: profile.id,
    malUsername: profile.name,
    accessToken: tokenResult.value.access_token,
    refreshToken: tokenResult.value.refresh_token,
    expiresInSeconds: tokenResult.value.expires_in,
  });

  return clearCookies(redirectWithStatus("baglandi"));
}
