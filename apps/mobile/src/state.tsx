import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ActivityIndicator, AppState, StyleSheet, Text, View, useColorScheme } from "react-native";
import {
  ApiError,
  api,
  clearToken,
  errorMessage,
  getToken,
  restoreClient,
  setSafeModeHeader,
  signInWithPassword,
  signOutRequest,
} from "./api";
import { font, palettes, space, type Palette, type ThemeName } from "./theme";

/* --------------------------------------------------------------------------
   Tema
   -------------------------------------------------------------------------- */

type ThemePreference = "system" | ThemeName;

interface ThemeContextValue {
  palette: Palette;
  themeName: ThemeName;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_KEY = "sa_theme_preference";

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((stored) => {
        if (stored === "system" || stored === "light" || stored === "dark" || stored === "amoled") {
          setPreferenceState(stored);
        }
      })
      .catch(() => undefined);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => undefined);
  }, []);

  const themeName: ThemeName =
    preference === "system" ? (system === "light" ? "light" : "dark") : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({ palette: palettes[themeName], themeName, preference, setPreference }),
    [themeName, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme ThemeProvider içinde kullanılmalı");
  return context;
}

/** Kısayol: bileşenlerin çoğu yalnızca paleti ister. */
export function usePalette(): Palette {
  return useTheme().palette;
}

/* --------------------------------------------------------------------------
   Oturum
   -------------------------------------------------------------------------- */

export interface AppUser {
  id: string;
  username: string | null;
  name: string;
  image: string | null;
  isPrivate: boolean;
  muted: boolean;
  frozen: boolean;
  adultContentEnabled: boolean;
  bio: string | null;
  showOnlineStatus: boolean;
  bannerKey: string;
}

export interface Bootstrap {
  user: AppUser;
  notifications: { unread: number };
  balance: { xp: number; credits: number } | null;
  release: { releaseId: number | null; version: string; label: string } | null;
  signupsEnabled: boolean;
  /** Sunucudaki rol izinleri; yönetim girişi buna göre gösterilir. */
  permissions?: string[];
}

/** Yönetim paneline giriş hakkı veren izinler (web'deki `MODERATION_ENTRY_PERMISSIONS`). */
export const MODERATION_ENTRY_PERMISSIONS = [
  "reports.review",
  "content.remove",
  "users.warn",
  "users.mute",
  "users.ban",
  "roles.manage",
  "dmca.review",
  "xp.configure",
] as const;

type SessionStatus = "loading" | "anon" | "auth";

interface SessionContextValue {
  status: SessionStatus;
  user: AppUser | null;
  bootstrap: Bootstrap | null;
  unread: number;
  permissions: string[];
  safeMode: boolean;
  setSafeMode: (next: boolean) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: (quiet?: boolean) => Promise<void>;
  toast: (message: string) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const SAFE_MODE_KEY = "sa_safe_mode";

export function AppProvider({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <SessionProvider>
        <ToastProvider>{children}</ToastProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}

function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [safeMode, setSafeModeState] = useState(false);

  const refresh = useCallback(async (quiet = false) => {
    if (!getToken()) {
      setStatus("anon");
      setBootstrap(null);
      return;
    }
    try {
      const data = await api<Bootstrap>("/api/app/bootstrap");
      setBootstrap(data);
      setStatus("auth");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearToken();
        setBootstrap(null);
        setStatus("anon");
        return;
      }
      if (!quiet) setStatus((current) => (current === "auth" ? current : "anon"));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await AsyncStorage.getItem(SAFE_MODE_KEY).catch(() => null);
      if (!cancelled && stored === "1") {
        setSafeModeState(true);
        setSafeModeHeader(true);
      }
      await restoreClient().catch(() => undefined);
      if (cancelled) return;
      await refresh();
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const setSafeMode = useCallback(
    (next: boolean) => {
      setSafeModeState(next);
      setSafeModeHeader(next);
      AsyncStorage.setItem(SAFE_MODE_KEY, next ? "1" : "0").catch(() => undefined);
      void refresh(true);
    },
    [refresh],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      await signInWithPassword(email, password);
      await refresh();
    },
    [refresh],
  );

  /*
   * Uygulama öne geldiğinde oturum tazelenir: TV'de eşleştirme onayı, başka bir cihazda
   * verilen yaptırım ya da hesap dondurma bu cihaza hemen yansır. Ağ yoksa sessizce geçilir.
   */
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh(true);
    });
    return () => subscription.remove();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await signOutRequest();
    setBootstrap(null);
    setStatus("anon");
  }, []);

  const value = useMemo<Omit<SessionContextValue, "toast">>(
    () => ({
      status,
      user: bootstrap?.user ?? null,
      bootstrap,
      unread: bootstrap?.notifications.unread ?? 0,
      permissions: bootstrap?.permissions ?? [],
      safeMode,
      setSafeMode,
      signIn,
      signOut,
      refresh,
    }),
    [status, bootstrap, safeMode, setSafeMode, signIn, signOut, refresh],
  );

  return (
    <SessionContext.Provider value={value as SessionContextValue}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession AppProvider içinde kullanılmalı");
  return context;
}

/** Oturum açmış kullanıcı; yoksa null (ekranların çoğu misafiri de destekler). */
export function useViewer(): AppUser | null {
  return useSession().user;
}

/** Yönetim girişi: oturumdaki izinlerden biri moderasyon girişine yetiyor mu? */
export function useCanModerate(): boolean {
  const { permissions } = useSession();
  return permissions.some((permission) =>
    (MODERATION_ENTRY_PERMISSIONS as readonly string[]).includes(permission),
  );
}

/* --------------------------------------------------------------------------
   Bildirim baloncuğu
   -------------------------------------------------------------------------- */

interface ToastContextValue {
  toast: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((next: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(next);
    timer.current = setTimeout(() => setMessage(null), 2800);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {message ? <ToastBubble message={message} /> : null}
    </ToastContext.Provider>
  );
}

function ToastBubble({ message }: { message: string }) {
  const palette = usePalette();
  return (
    <View pointerEvents="none" style={styles.toastWrap}>
      <View style={[styles.toast, { backgroundColor: palette.foreground }]}>
        <Text style={[styles.toastText, { color: palette.background, fontFamily: font.medium }]}>
          {message}
        </Text>
      </View>
    </View>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast AppProvider içinde kullanılmalı");
  return context;
}

/** Hata mesajını tek yerden baloncuğa çevirir. */
export function useErrorToast() {
  const { toast } = useToast();
  return useCallback((error: unknown) => toast(errorMessage(error)), [toast]);
}

/* --------------------------------------------------------------------------
   Veri çekme
   -------------------------------------------------------------------------- */

export interface ApiState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: (quiet?: boolean) => Promise<void>;
}

/**
 * Basit istek kancası: ekran odağa geldiğinde sessizce tazeler, hata metnini Türkçe verir.
 * Önbellek yoktur — ana sayfa ve listeler her açılışta sunucudan gelir (tutarlılık > hız).
 */
export function useRemote<T>(path: string | null): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));

  const reload = useCallback(
    async (quiet = false) => {
      if (!path) {
        setData(null);
        setLoading(false);
        return;
      }
      if (!quiet) setLoading(true);
      try {
        const next = await api<T>(path);
        setData(next);
        setError(null);
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setLoading(false);
      }
    },
    [path],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}

export function LoadingBlock({ label }: { label?: string }) {
  const palette = usePalette();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={palette.primary} />
      {label ? (
        <Text style={{ color: palette.mutedForeground, fontFamily: font.regular, fontSize: 13 }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: space.xxl + space.lg,
    alignItems: "center",
    paddingHorizontal: space.lg,
  },
  toast: {
    maxWidth: 460,
    borderRadius: 14,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  toastText: { fontSize: 14, lineHeight: 19 },
  loading: { paddingVertical: space.xxl, alignItems: "center", gap: space.md },
});
