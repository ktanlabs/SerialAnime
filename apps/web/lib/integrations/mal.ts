import "server-only";

/**
 * MyAnimeList OAuth2 (PKCE). Uç noktalar ve "yalnızca plain code_challenge_method desteklenir"
 * kuralı MAL'ın resmi dokümanından doğrulandı (myanimelist.net/apiconfig/references/authorization,
 * 2026-09-20 tarihinde arama aracıyla kontrol edildi) — bu, projedeki diğer "doğrulanmadı" notlarından
 * farklı olarak GERÇEKTEN kontrol edilmiş bir kaynağa dayanıyor. Yine de MAL bu davranışı önceden
 * haber vermeden değiştirebilir; dağıtımdan önce aynı sayfa tekrar kontrol edilmeli.
 */

import type { MalListEntry } from "@serialanime/shared";

const AUTHORIZE_URL = "https://myanimelist.net/v1/oauth2/authorize";
const TOKEN_URL = "https://myanimelist.net/v1/oauth2/token";
const API_BASE = "https://api.myanimelist.net/v2";

function requireClientId(): string {
  const id = process.env.MAL_CLIENT_ID;
  if (!id) throw new Error("MAL_CLIENT_ID tanımlı değil.");
  return id;
}

/** MAL yalnızca "plain" yöntemi desteklediği için code_challenge, code_verifier ile AYNIDIR. */
export function generateCodeVerifier(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(64));
  return Buffer.from(bytes).toString("base64url").slice(0, 128); // 43–128 karakter şartını karşılar
}

export function generateState(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
}

export function buildAuthorizeUrl(params: { state: string; codeVerifier: string; redirectUri: string }): string {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", requireClientId());
  url.searchParams.set("state", params.state);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("code_challenge", params.codeVerifier);
  url.searchParams.set("code_challenge_method", "plain");
  return url.toString();
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

export type MalTokenResult = { ok: true; value: TokenResponse } | { ok: false };

export async function exchangeCodeForToken(params: { code: string; codeVerifier: string; redirectUri: string }): Promise<MalTokenResult> {
  const body = new URLSearchParams({
    client_id: requireClientId(),
    grant_type: "authorization_code",
    code: params.code,
    code_verifier: params.codeVerifier,
    redirect_uri: params.redirectUri,
  });
  // "Other" uygulama türünde istemci sırrı yok; tanımlıysa gönderilir ("Web" türü için gerekebilir).
  const secret = process.env.MAL_CLIENT_SECRET;
  if (secret) body.set("client_secret", secret);

  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false };
    return { ok: true, value: (await response.json()) as TokenResponse };
  } catch {
    return { ok: false };
  }
}

export interface MalProfile {
  id: string;
  name: string;
}

export async function fetchMalProfile(accessToken: string): Promise<MalProfile | null> {
  try {
    const response = await fetch(`${API_BASE}/users/@me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { id: number; name: string };
    return { id: String(data.id), name: data.name };
  } catch {
    return null;
  }
}

/** Süresi dolan erişim belirtecini yenileme belirteciyle yeniler. */
export async function refreshAccessToken(refreshToken: string): Promise<MalTokenResult> {
  const body = new URLSearchParams({ client_id: requireClientId(), grant_type: "refresh_token", refresh_token: refreshToken });
  const secret = process.env.MAL_CLIENT_SECRET;
  if (secret) body.set("client_secret", secret);
  try {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false };
    return { ok: true, value: (await response.json()) as TokenResponse };
  } catch {
    return { ok: false };
  }
}

export type MalListPageResult =
  | { ok: true; entries: MalListEntry[]; hasNext: boolean }
  | { ok: false; status: number | null };

/** Kendi liste sayfası (en fazla 1000 kayıt). `status: 401` → belirteç geçersiz/süresi dolmuş. */
export async function fetchMalAnimeListPage(accessToken: string, offset: number): Promise<MalListPageResult> {
  const url = new URL(`${API_BASE}/users/@me/animelist`);
  url.searchParams.set("fields", "list_status");
  url.searchParams.set("limit", "1000");
  url.searchParams.set("offset", String(offset));
  url.searchParams.set("nsfw", "true");
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    if (!response.ok) return { ok: false, status: response.status };
    const data = (await response.json()) as { data?: MalListEntry[]; paging?: { next?: string } };
    return { ok: true, entries: Array.isArray(data.data) ? data.data : [], hasNext: Boolean(data.paging?.next) };
  } catch {
    return { ok: false, status: null };
  }
}
