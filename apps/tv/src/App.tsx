import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { applyPrefsToDocument, usePrefs, useSession } from "@serialanime/app-core";
import { focusFirst, installSpatialNavigation } from "./lib/focus";
import { installBackButton, setupTvChrome } from "./lib/tvNative";
import { SideNav } from "./components/SideNav";
import { TvAuth } from "./screens/Auth";
import { Home } from "./screens/Home";
import { Browse } from "./screens/Browse";
import { Search } from "./screens/Search";
import { Calendar } from "./screens/Calendar";
import { Detail } from "./screens/Detail";
import { Watch } from "./screens/Watch";
import { Library } from "./screens/Library";
import { Settings } from "./screens/Settings";

function Shell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isPlayer = pathname.startsWith("/izle/");

  useEffect(() => installSpatialNavigation(), []);

  useEffect(() => {
    if (!isPlayer) focusFirst();
  }, [pathname, isPlayer]);

  useEffect(() => {
    return installBackButton(() => {
      if (window.location.hash && window.location.hash !== "#/") {
        navigate(-1);
        return true;
      }
      return false;
    });
  }, [navigate]);

  return (
    <div className={isPlayer ? "tv-shell tv-shell--player" : "tv-shell"}>
      {!isPlayer ? <SideNav /> : null}
      <main className="tv-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/kesfet" element={<Browse />} />
          <Route path="/ara" element={<Search />} />
          <Route path="/takvim" element={<Calendar />} />
          <Route path="/kitaplik" element={<Library />} />
          <Route path="/ayarlar" element={<Settings />} />
          <Route path="/anime/:slug" element={<Detail />} />
          <Route path="/izle/:slug/:episode" element={<Watch />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  const prefs = usePrefs();
  const session = useSession();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    applyPrefsToDocument(prefs);
  }, [prefs]);

  useEffect(() => {
    void setupTvChrome();
    const timer = window.setTimeout(() => setReady(true), 120);
    return () => window.clearTimeout(timer);
  }, []);

  if (!ready || session.loading) {
    return (
      <div className="tv-splash">
        <span className="tv-splash__mark" aria-hidden="true">SA</span>
        <p>{session.loading ? "Sunucuya bağlanılıyor…" : "Hazırlanıyor…"}</p>
      </div>
    );
  }

  if (!session.signedIn) {
    return (
      <HashRouter>
        <TvAuth />
      </HashRouter>
    );
  }

  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
