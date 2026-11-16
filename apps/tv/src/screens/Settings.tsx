import { useEffect, useState } from "react";
import { api, apiWrite, applyPrefsToDocument, clearSearchHistory, logout, normalizeBase, setApiBase, updatePrefs, useApiBase, usePrefs, useQuery } from "@serialanime/app-core";

const ACCENT_HUES = [258, 214, 152, 26, 342];

/** Ayarlar: görünüm tercihleri cihazda, hesap ayarları sitenin `/api/settings/*` uçlarında. */
export function Settings() {
  const prefs = usePrefs();
  const base = useApiBase();
  const [server, setServer] = useState(base);
  const [serverSaved, setServerSaved] = useState(false);

  const privacy = useQuery("settings:privacy", () => api.privacy(), { maxAgeMs: 60_000 });
  const player = useQuery("settings:player", () => api.playerPrefs(), { maxAgeMs: 60_000 });
  const [autoSkip, setAutoSkip] = useState<boolean | null>(null);
  const [autoplay, setAutoplay] = useState<boolean | null>(null);

  useEffect(() => {
    applyPrefsToDocument(prefs);
  }, [prefs]);

  useEffect(() => {
    if (player.data) {
      setAutoSkip((value) => value ?? player.data!.autoSkipIntro);
      setAutoplay((value) => value ?? player.data!.autoplayNextEpisode);
    }
  }, [player.data]);

  return (
    <div className="tv-screen">
      <div className="tv-page-head">
        <h1 className="tv-page-title">Ayarlar</h1>
      </div>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Görünüm</h2>
        </header>
        <div className="tv-rail__row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          {(["dark", "amoled", "light"] as const).map((theme) => (
            <button
              key={theme}
              type="button"
              data-focusable
              className={prefs.theme === theme ? "tv-chip is-active" : "tv-chip"}
              onClick={() => updatePrefs({ theme })}
            >
              {theme === "dark" ? "Koyu" : theme === "amoled" ? "OLED" : "Açık"}
            </button>
          ))}
        </div>
        <div className="tv-rail__row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          {ACCENT_HUES.map((hue) => (
            <button
              key={hue}
              type="button"
              data-focusable
              className={prefs.accentHue === hue ? "tv-chip is-active" : "tv-chip"}
              style={{ background: `oklch(0.66 0.18 ${hue})`, color: "oklch(0.14 0.02 265)" }}
              onClick={() => updatePrefs({ accentHue: hue })}
            >
              {prefs.accentHue === hue ? "✓" : ""}
            </button>
          ))}
        </div>
        <div className="tv-rail__row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          {(["small", "normal", "large"] as const).map((scale) => (
            <button
              key={scale}
              type="button"
              data-focusable
              className={prefs.fontScale === scale ? "tv-chip is-active" : "tv-chip"}
              onClick={() => updatePrefs({ fontScale: scale })}
            >
              {scale === "small" ? "Küçük" : scale === "normal" ? "Normal" : "Büyük"}
            </button>
          ))}
        </div>
        <div className="tv-rail__row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          {(["full", "calm"] as const).map((motion) => (
            <button
              key={motion}
              type="button"
              data-focusable
              className={prefs.motion === motion ? "tv-chip is-active" : "tv-chip"}
              onClick={() => updatePrefs({ motion })}
            >
              {motion === "full" ? "Hareket tam" : "Hareket az"}
            </button>
          ))}
        </div>
      </section>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Oynatıcı (hesap)</h2>
        </header>
        <div className="tv-setting">
          <div className="tv-setting__text">Açılışı otomatik atla</div>
          <button
            type="button"
            data-focusable
            className="tv-chip"
            onClick={() => {
              const next = !(autoSkip ?? false);
              setAutoSkip(next);
              void apiWrite.setPlayerPrefs({ autoSkipIntro: next });
            }}
          >
            {autoSkip ? "Açık" : "Kapalı"}
          </button>
        </div>
        <div className="tv-setting">
          <div className="tv-setting__text">Sonraki bölümü otomatik aç</div>
          <button
            type="button"
            data-focusable
            className="tv-chip"
            onClick={() => {
              const next = !(autoplay ?? false);
              setAutoplay(next);
              void apiWrite.setPlayerPrefs({ autoplayNextEpisode: next });
            }}
          >
            {autoplay ? "Açık" : "Kapalı"}
          </button>
        </div>
      </section>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Gizlilik (hesap)</h2>
        </header>
        {privacy.data ? (
          <div className="tv-setting">
            <div className="tv-setting__text">Gizli hesap</div>
            <button
              type="button"
              data-focusable
              className="tv-chip"
              onClick={() => {
                void apiWrite.setPrivacy(!(privacy.data?.isPrivate ?? false)).then(() => privacy.refresh());
              }}
            >
              {privacy.data.isPrivate ? "Gizli" : "Açık"}
            </button>
          </div>
        ) : null}
        {privacy.data && privacy.data.pendingRequests > 0 ? (
          <p className="tv-rail__sub">{privacy.data.pendingRequests} bekleyen takip isteği var.</p>
        ) : null}
      </section>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Sunucu</h2>
        </header>
        <div className="tv-setting">
          <input
            data-focusable
            value={server}
            onChange={(event) => setServer(event.target.value)}
            inputMode="url"
            style={{ flex: 1, minWidth: 0, padding: "0.5rem 0.7rem", borderRadius: "0.6rem", border: "1px solid var(--border)", background: "var(--card)", color: "var(--foreground)" }}
          />
          <button
            type="button"
            data-focusable
            className="tv-btn tv-btn--ghost"
            onClick={() => {
              const next = normalizeBase(server);
              if (!next) return;
              setApiBase(next);
              setServerSaved(true);
              window.setTimeout(() => setServerSaved(false), 1500);
            }}
          >
            {serverSaved ? "Kaydedildi" : "Kaydet"}
          </button>
        </div>
        <p className="tv-rail__sub">Adresi değiştirirsen yeniden giriş gerekir.</p>
      </section>

      <section className="tv-rail">
        <header className="tv-rail__head">
          <h2 className="tv-rail__title">Veri</h2>
        </header>
        <div className="tv-rail__row" style={{ gap: "0.6rem" }}>
          <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={clearSearchHistory}>
            Arama geçmişi temizle
          </button>
          <button type="button" data-focusable className="tv-btn tv-btn--ghost" onClick={() => void logout()}>
            Çıkış yap
          </button>
        </div>
      </section>
    </div>
  );
}
