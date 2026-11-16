import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { LogoMark } from "./components/LogoMark";
import { TabBar } from "./components/TabBar";
import { applyPrefsToDocument, usePrefs, useSession } from "@serialanime/app-core";
import { AuthScreen } from "./screens/Auth";
import { HomeScreen } from "./screens/Home";
import { BrowseScreen } from "./screens/Browse";
import { SearchScreen } from "./screens/Search";
import { CalendarScreen } from "./screens/Calendar";
import { AnimeDetailScreen } from "./screens/AnimeDetail";
import { WatchScreen } from "./screens/Watch";
import { LibraryScreen } from "./screens/Library";
import { CommunityScreen } from "./screens/Community";
import { NotificationsScreen } from "./screens/Notifications";
import { ProfileScreen } from "./screens/Profile";
import { SettingsScreen } from "./screens/Settings";

/** Yönlendirme sonrası sayfayı başa al (hash yönlendirmesinde tarayıcı bunu yapmaz). */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

function Shell() {
  const { pathname } = useLocation();
  const immersive = pathname.startsWith("/izle/");
  return (
    <div className={immersive ? "app app--immersive" : "app"}>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/kesfet" element={<BrowseScreen />} />
        <Route path="/ara" element={<SearchScreen />} />
        <Route path="/takvim" element={<CalendarScreen />} />
        <Route path="/anime/:slug" element={<AnimeDetailScreen />} />
        <Route path="/izle/:animeId/:episode" element={<WatchScreen />} />
        <Route path="/kitaplik" element={<LibraryScreen />} />
        <Route path="/topluluk" element={<CommunityScreen />} />
        <Route path="/bildirimler" element={<NotificationsScreen />} />
        <Route path="/profil" element={<ProfileScreen />} />
        <Route path="/ayarlar" element={<SettingsScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {immersive ? null : <TabBar />}
    </div>
  );
}

function Splash({ message }: { message: string }) {
  return (
    <div className="splash">
      <LogoMark />
      <p className="muted">{message}</p>
    </div>
  );
}

export function App() {
  const prefs = usePrefs();
  const [ready, setReady] = useState(false);
  const session = useSession();

  useEffect(() => {
    applyPrefsToDocument(prefs);
  }, [prefs]);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 120);
    return () => window.clearTimeout(timer);
  }, []);

  if (!ready) return <Splash message="Hazırlanıyor…" />;
  if (session.loading) return <Splash message="Sunucuya bağlanılıyor…" />;
  // Sunucu adresi yoksa ya da oturum yoksa giriş ekranı (orada sunucu adresi de sorulur).
  if (!session.signedIn) return <AuthScreen />;

  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
