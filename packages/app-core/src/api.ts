import { apiBase, emitUnauthorized, getToken, setToken } from "./config";
import type {
  AnimeDetail,
  Bootstrap,
  CalendarResponse,
  CatalogResponse,
  CommentDto,
  HomeFeed,
  LibraryEntryDto,
  LibraryResponse,
  ListSummary,
  PlayerStreamReady,
  PostDto,
  ProfileResponse,
  TimelinePage,
  LibraryStatus,
} from "./dto";

/** Sunucunun `{ error: "kod" }` gövdesiyle gelen hata. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function url(path: string): string {
  return `${apiBase()}${path}`;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Bearer token gönderilsin mi (varsayılan: varsa gönder). */
  auth?: boolean;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (options.auth !== false && token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(url(path), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "omit",
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === "AbortError") throw error;
    throw new ApiError(0, "network");
  }

  // Bearer oturumu düştüyse uygulama giriş ekranına döner (yalnızca kimlikli çağrılarda).
  if (response.status === 401 && options.auth !== false) emitUnauthorized();

  const text = await response.text();
  const payload: unknown = text ? safeJson(text) : null;

  if (!response.ok) {
    const code =
      payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error: unknown }).error)
        : `http_${response.status}`;
    throw new ApiError(response.status, code);
  }

  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ oturum --- */

export interface AuthSession {
  user: { id: string; username: string | null; name: string; email: string; image: string | null };
  session: { id: string; expiresAt: string };
}

/**
 * Better Auth uçları kendi biçimini kullanır. Bearer eklentisi giriş cevabında
 * `set-auth-token` başlığını verir; token saklanır ve sonraki isteklerde gönderilir.
 */
async function authCall<T>(path: string, body: unknown): Promise<{ data: T; token: string | null }> {
  const response = await fetch(url(path), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    credentials: "omit",
  });
  const text = await response.text();
  const payload: unknown = text ? safeJson(text) : null;
  if (!response.ok) {
    const code =
      payload && typeof payload === "object" && "message" in payload
        ? String((payload as { message: unknown }).message)
        : payload && typeof payload === "object" && "code" in payload
          ? String((payload as { code: unknown }).code)
          : `http_${response.status}`;
    throw new ApiError(response.status, code);
  }
  return { data: payload as T, token: response.headers.get("set-auth-token") };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { token } = await authCall<unknown>("/api/auth/sign-in/email", { email, password });
  if (token) setToken(token);
}

export interface SignUpInput {
  email: string;
  password: string;
  name: string;
  username: string;
  birthDate: string;
}

export async function signUpWithEmail(input: SignUpInput): Promise<void> {
  const { token } = await authCall<unknown>("/api/auth/sign-up/email", { ...input, callbackURL: "/" });
  if (token) setToken(token);
}

export async function signOut(): Promise<void> {
  try {
    await request("/api/auth/sign-out", { method: "POST", body: {} });
  } catch {
    /* sunucuya ulaşılamasa da yerel token temizlenir */
  }
  setToken(null);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await authCall<unknown>("/api/auth/forget-password", { email, redirectTo: "/sifre-sifirla" });
}

/* -------------------------------------------------------------------- okuma --- */

export const api = {
  bootstrap: () => request<Bootstrap>("/api/app/bootstrap"),

  home: () => request<HomeFeed>("/api/app/home"),

  catalog: (params: Record<string, string | number | null | undefined>) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
    }
    const query = search.toString();
    return request<CatalogResponse>(`/api/app/catalog${query ? `?${query}` : ""}`);
  },

  anime: (slug: string) => request<AnimeDetail>(`/api/app/anime/${encodeURIComponent(slug)}`),

  calendar: (season?: string | null, year?: number | null) => {
    const search = new URLSearchParams();
    if (season) search.set("sezon", season);
    if (year) search.set("yil", String(year));
    const query = search.toString();
    return request<CalendarResponse>(`/api/app/calendar${query ? `?${query}` : ""}`);
  },

  library: (filter: string) => request<LibraryResponse>(`/api/app/library?durum=${filter}`),

  profile: () => request<ProfileResponse>("/api/app/profile"),

  timeline: (before?: string | null) =>
    request<TimelinePage>(`/api/posts${before ? `?before=${encodeURIComponent(before)}` : ""}`),

  replies: (postId: string) => request<{ replies: PostDto[] }>(`/api/posts/${postId}/replies`),

  comments: (animeId: number, episode: number) =>
    request<{ comments: CommentDto[]; signedIn: boolean }>(`/api/comments?animeId=${animeId}&episode=${episode}`),

  notifications: () =>
    request<{ groups: unknown; unreadCount: number }>("/api/notifications"),

  playerStream: (animeId: number, episode: number) =>
    request<PlayerStreamReady>(`/api/player/stream?animeId=${animeId}&episode=${episode}`),

  lists: () => request<{ lists: ListSummary[] }>("/api/lists"),

  playerPrefs: () => request<{ autoSkipIntro: boolean; autoplayNextEpisode: boolean }>("/api/settings/player"),

  privacy: () => request<{ isPrivate: boolean; pendingRequests: number }>("/api/settings/privacy"),
};

/* ------------------------------------------------------------------- yazma --- */

export const apiWrite = {
  setLibrary: (animeId: number, patch: Partial<LibraryEntryDto>) =>
    request<LibraryEntryDto>(`/api/library/${animeId}`, { method: "PUT", body: patch }),

  saveProgress: (animeId: number, episode: number, positionSec: number, durationSec: number) =>
    request<{ ok: boolean; completed: boolean }>("/api/progress", {
      method: "PUT",
      body: { animeId, episode, positionSec: Math.round(positionSec), durationSec: Math.round(durationSec) },
    }),

  createPost: (body: string, parentId?: string) =>
    request<{ post: PostDto }>("/api/posts", { method: "POST", body: { body, parentId: parentId ?? null } }),

  likePost: (postId: string, active: boolean) =>
    request<{ active: boolean }>(`/api/posts/${postId}/like`, { method: "POST", body: { active } }),

  bookmarkPost: (postId: string, active: boolean) =>
    request<{ active: boolean }>(`/api/posts/${postId}/bookmark`, { method: "POST", body: { active } }),

  createComment: (input: { animeId: number; episode: number; body: string; parentId?: string | null; isSpoiler?: boolean }) =>
    request<{ comment: CommentDto }>("/api/comments", { method: "POST", body: input }),

  markNotificationsRead: () => request<{ ok: boolean }>("/api/notifications/read", { method: "POST" }),

  setPrivacy: (isPrivate: boolean) =>
    request<{ isPrivate: boolean }>("/api/settings/privacy", { method: "POST", body: { isPrivate } }),

  setAdultContent: (enabled: boolean) =>
    request<{ enabled: boolean }>("/api/settings/adult-content", { method: "POST", body: { enabled } }),

  setPlayerPrefs: (patch: { autoSkipIntro?: boolean; autoplayNextEpisode?: boolean }) =>
    request<Record<string, boolean>>("/api/settings/player", { method: "POST", body: patch }),
};

/** Kütüphane durum etiketleri (site ile aynı değerler). */
export const LIBRARY_STATUS_LABELS: Record<LibraryStatus, string> = {
  watching: "İzliyorum",
  completed: "Bitirdim",
  planned: "Planladım",
  paused: "Ara verdim",
  dropped: "Bıraktım",
};

export const LIBRARY_STATUS_ORDER: LibraryStatus[] = ["watching", "completed", "planned", "paused", "dropped"];
