import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

/**
 * SerialAnime API istemcisi.
 *
 * Sitenin gerçek uç noktalarını kullanır: web, çerezle oturum açar; native istemci httpOnly çerez
 * taşıyamadığı için aynı oturumu `Authorization: Bearer …` başlığıyla taşır (Better Auth `bearer`
 * eklentisi). Veri, filtre (18+ / Safe Mode) ve iş kuralları sunucuda, web ile aynı fonksiyonlardadır.
 */

const DEFAULT_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://serialanime.vercel.app"
).replace(/\/+$/, "");

const TOKEN_KEY = "sa_auth_token";
const BASE_URL_KEY = "sa_base_url";

let baseUrl = DEFAULT_BASE_URL;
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

/** Sunucu adresi değişince token geçersizdir: kullanıcı yeniden giriş yapar. */
export async function setBaseUrl(next: string): Promise<string> {
  const normalized = /^https?:\/\//.test(next.trim()) ? next.trim() : `https://${next.trim()}`;
  const value = normalized.replace(/\/+$/, "");
  baseUrl = value;
  await AsyncStorage.setItem(BASE_URL_KEY, value);
  return value;
}

export async function restoreClient(): Promise<void> {
  const [storedToken, storedBase] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY).catch(() => null),
    AsyncStorage.getItem(BASE_URL_KEY).catch(() => null),
  ]);
  token = storedToken;
  if (storedBase) baseUrl = storedBase;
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
    const code =
      typeof record.error === "string" ? record.error : `http_${response.status}`;
    const message = typeof record.message === "string" ? record.message : undefined;
    throw new ApiError(code, response.status, message);
  }

  return payload as T;
}

/** Sunucudan gelen göreli medya adreslerini (oynatıcı proxy'si) mutlak adrese çevirir. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
}

function tokenFromResponse(response: Response): string | null {
  return (
    response.headers.get("set-auth-token") ??
    response.headers.get("Set-Auth-Token") ??
    null
  );
}

export interface SignUpInput {
  email: string;
  password: string;
  name: string;
  username: string;
  birthDate: string;
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(payload?.message ?? `http_${response.status}`, response.status, payload?.message);
  }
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
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(payload?.message ?? `http_${response.status}`, response.status, payload?.message);
  }
  const next = tokenFromResponse(response);
  // E-posta doğrulaması açıksa oturum açılmaz: giriş ekranına dönülür.
  if (next) await persistToken(next);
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
      return "Oturum sona erdi. Yeniden giriş yap.";
    case "rate_limited":
      return "Çok fazla istek gönderdin. Biraz bekle.";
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
