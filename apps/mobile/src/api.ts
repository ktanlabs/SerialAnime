import * as SecureStore from "expo-secure-store";

/**
 * SerialAnime API istemcisi.
 *
 * Sitenin gerçek uç noktalarını kullanır: web, çerezle oturum açar; native istemci httpOnly çerez
 * taşıyamadığı için aynı oturumu `Authorization: Bearer …` başlığıyla taşır (Better Auth `bearer`
 * eklentisi). Veri, filtre (18+ / Safe Mode) ve iş kuralları sunucuda, web ile aynı fonksiyonlardadır.
 */

/**
 * Sunucu adresi sabittir: kullanıcı değiştiremez (ayarlarda alan yoktur).
 * `serialanime.us.ci` dağıtımın kendi alan adıdır; web ve uygulama aynı API'yi kullanır.
 * Geliştirme sırasında `EXPO_PUBLIC_API_URL` ile yerel sunucuya yönlendirilebilir.
 */
export const SERVER_URL = "https://serialanime.us.ci";

const TOKEN_KEY = "sa_auth_token";

let baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? SERVER_URL).replace(/\/+$/, "");
let token: string | null = null;
let safeMode = false;

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(code: string, status: number, message?: string) {
    super(message ?? code);
    this.code = code;
    this.status = status;
  }
}

export function getBaseUrl(): string {
  return baseUrl;
}

export function getToken(): string | null {
  return token;
}

export function setSafeModeHeader(value: boolean): void {
  safeMode = value;
}

export async function restoreClient(): Promise<void> {
  token = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
}

/**
 * TV eşleştirmesinden gelen oturum anahtarını yazar.
 *
 * Native TV çerez taşımadığı için onaylanan eşleştirme, telefonun oturumunu bearer anahtarı
 * olarak devreder (`/api/pair/token`); anahtar buradan itibaren diğer cihazlarla aynı şekilde
 * kullanılır.
 */
export async function setSessionToken(next: string): Promise<void> {
  await persistToken(next);
}

async function persistToken(next: string | null): Promise<void> {
  token = next;
  if (next) await SecureStore.setItemAsync(TOKEN_KEY, next).catch(() => undefined);
  else await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Kapalıysa oturum gönderilmez (ör. giriş). */
  auth?: boolean;
  timeoutMs?: number;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, timeoutMs = 20_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (auth && token) headers.authorization = `Bearer ${token}`;
  if (safeMode) headers["x-safe-mode"] = "1";
  /*
   * Origin başlığı GÖNDERİLMEZ: native istemcinin tarayıcı kaynağı yoktur ve Better Auth,
   * beyaz listesinde olmayan bir Origin gördüğünde isteği 403 INVALID_ORIGIN ile reddeder
   * (dağıtımın özel alan adı vercel.app adresinden farklı olabiliyor). Bearer akışı kaynak
   * doğrulaması gerektirmez; tarayıcıdaki çerez akışı etkilenmez.
   */

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    const aborted = error instanceof Error && error.name === "AbortError";
    throw new ApiError(aborted ? "timeout" : "network", 0);
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const record = (payload ?? {}) as { error?: unknown; message?: unknown };
    const code = typeof record.error === "string" ? record.error : `http_${response.status}`;
    const message = typeof record.message === "string" ? record.message : undefined;
    throw new ApiError(code, response.status, message);
  }

  return payload as T;
}

/**
 * Sunucudan gelen göreli adresleri (avatar, banner, poster, oynatıcı proxy'si) mutlak adrese çevirir.
 * `user.image` gibi alanlar `/avatars/...` biçiminde göreli gelir; doğrudan `<Image>`'a verilirse
 * native tarafta yüklenmez (profil fotoğrafının görünmemesinin nedeni buydu).
 */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^(https?:|data:|file:|content:)/.test(path)) return path;
  if (path.startsWith("//")) return `https:${path}`;
  return `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
}

function tokenFromResponse(response: Response): string | null {
  return response.headers.get("set-auth-token") ?? response.headers.get("Set-Auth-Token") ?? null;
}

export interface SignUpInput {
  email: string;
  password: string;
  name: string;
  username: string;
  birthDate: string;
}

interface AuthErrorPayload {
  message?: string;
  code?: string;
  error?: string;
}

/** Better Auth hata gövdesini tek biçime indirir (kod her zaman büyük harfli gelir). */
async function authFailure(response: Response): Promise<ApiError> {
  const payload = (await response.json().catch(() => null)) as AuthErrorPayload | null;
  const code = payload?.code ?? payload?.error ?? `http_${response.status}`;
  return new ApiError(code, response.status, payload?.message);
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    // `rememberMe`: web'deki "beni hatırla" ile aynı ömrü verir (30 gün).
    body: JSON.stringify({ email: email.trim(), password, rememberMe: true }),
  });
  if (!response.ok) throw await authFailure(response);
  const next = tokenFromResponse(response);
  if (!next) throw new ApiError("no_token", 500);
  await persistToken(next);
}

export async function signUpWithPassword(input: SignUpInput): Promise<void> {
  const response = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      email: input.email.trim(),
      password: input.password,
      name: input.name.trim(),
      username: input.username.trim(),
      birthDate: input.birthDate,
    }),
  });
  if (!response.ok) throw await authFailure(response);
  const next = tokenFromResponse(response);
  // E-posta doğrulaması açıksa oturum açılmaz: giriş ekranına dönülür.
  if (next) await persistToken(next);
}

/**
 * Doğrulama e-postasını yeniden gönderir.
 *
 * E-posta doğrulaması zorunlu olduğundan, doğrulanmamış hesapla giriş denemesi 403 döner ve
 * kullanıcı uygulamada çıkmaz sokakta kalırdı. Bu çağrı sitedeki akışın native karşılığıdır.
 */
export async function resendVerification(email: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/auth/send-verification-email`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email: email.trim(), callbackURL: "/" }),
  });
  if (!response.ok) throw await authFailure(response);
}

export async function signOutRequest(): Promise<void> {
  await api("/api/auth/sign-out", { method: "POST", auth: true }).catch(() => undefined);
  await persistToken(null);
}

export async function clearToken(): Promise<void> {
  await persistToken(null);
}

/** ApiError kodlarını kullanıcıya gösterilecek Türkçe metne çevirir. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Beklenmeyen bir hata oluştu. Tekrar dene.";
  switch (error.code) {
    case "network":
      return "Sunucuya ulaşılamadı. Bağlantını kontrol et.";
    case "timeout":
      return "Sunucu yanıt vermedi. Tekrar dene.";
    case "unauthorized":
    case "UNAUTHORIZED":
      return "Oturum sona erdi. Yeniden giriş yap.";
    /* Better Auth giriş/kayıt hataları — siteyle aynı metinler. */
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
      return "E-posta veya şifre hatalı.";
    case "EMAIL_NOT_VERIFIED":
      return "E-postanı doğrulaman gerekiyor. Gelen kutundaki bağlantıyı aç.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Bu e-posta ile bir hesap zaten var. Giriş yapmayı dene.";
    case "USERNAME_IS_ALREADY_TAKEN":
      return "Bu kullanıcı adı alınmış. Başka bir tane dene.";
    case "INVALID_USERNAME":
      return "Kullanıcı adı 3-24 karakter; yalnızca küçük harf, sayı ve _ olabilir.";
    case "PASSWORD_TOO_SHORT":
      return "Şifre çok kısa. En az 10 karakter gir.";
    case "PASSWORD_TOO_LONG":
      return "Şifre çok uzun.";
    case "TOO_MANY_REQUESTS":
    case "rate_limited":
      return "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.";
    case "INVALID_EMAIL":
      return "Geçerli bir e-posta adresi gir.";
    case "no_token":
      return "Giriş tamamlanamadı. Tekrar dene.";
    case "frozen":
      return "Hesabın dondurulmuş. Ayarlardan geri açabilirsin.";
    case "muted":
      return "Şu an paylaşım yapamıyorsun (susturma etkin).";
    case "banned":
      return "Bu hesap yasaklandı.";
    case "not_found":
      return "İçerik bulunamadı.";
    case "forbidden":
      return "Bu içeriği görüntüleyemezsin.";
    default:
      return error.message && error.message !== error.code
        ? error.message
        : "İşlem tamamlanamadı. Tekrar dene.";
  }
}

/* --------------------------------------------------------------------------
   Cihaz eşleştirme (TV)
   -------------------------------------------------------------------------- */

export interface PairingStart {
  secret: string;
  userCode: string;
  expiresAt: string;
}

/**
 * TV'de eşleştirme başlatır: tek kullanımlık anahtar ve elle girilebilir 6 haneli kod.
 * Telefon tarafında QR `/esle/<secret>` adresini açar; onay, oturumu bu cihaza devreder.
 */
export async function pairStart(): Promise<PairingStart> {
  const response = await fetch(`${baseUrl}/api/pair/start`, {
    method: "POST",
    headers: { accept: "application/json" },
  });
  if (!response.ok) throw new ApiError(`http_${response.status}`, response.status);
  return (await response.json()) as PairingStart;
}

/** Onay geldi mi? TV birkaç saniyede bir sorar. */
export async function pairStatus(secret: string): Promise<"pending" | "approved" | "expired"> {
  const response = await fetch(`${baseUrl}/api/pair/status`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ secret }),
  });
  const data = (await response.json().catch(() => null)) as { status?: string } | null;
  if (data?.status === "approved") return "approved";
  if (data?.status === "expired") return "expired";
  return "pending";
}

/**
 * Onaylanmış eşleştirmeyi bearer anahtarına çevirir (tek kullanım).
 * `pairStatus` "approved" dedikten sonra bir kez çağrılır.
 */
export async function pairToken(secret: string): Promise<string> {
  const response = await fetch(`${baseUrl}/api/pair/token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ secret }),
  });
  const data = (await response.json().catch(() => null)) as {
    status?: string;
    token?: string;
  } | null;
  if (!response.ok || data?.status !== "approved" || !data.token) {
    throw new ApiError(data?.status === "pending" ? "pending" : "expired", response.status);
  }
  return data.token;
}
