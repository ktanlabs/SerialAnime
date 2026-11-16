import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, LogOut, Server, ShieldCheck } from "lucide-react";
import {
  api,
  apiWrite,
  applyPrefsToDocument,
  clearSearchHistory,
  logout,
  normalizeBase,
  setApiBase,
  useApiBase,
  updatePrefs,
  usePrefs,
  useQuery,
} from "@serialanime/app-core";
import { AppBar } from "../components/AppBar";
import { Chip } from "@serialanime/app-core";
import { ErrorState, Screen, Section, Toggle } from "../components/ui";

const ACCENT_HUES = [258, 214, 152, 26, 342];

/**
 * Ayarlar: görünüm tercihleri cihazda tutulur; hesap/oynatıcı/gizlilik ayarları sitenin
 * `/api/settings/*` uçlarına yazılır (web ile aynı kayıtlar).
 */
export function SettingsScreen() {
  const prefs = usePrefs();
  const base = useApiBase();
  const [server, setServer] = useState(base);
  const [serverSaved, setServerSaved] = useState(false);

  const privacy = useQuery("settings:privacy", () => api.privacy(), { maxAgeMs: 60_000 });
  const player = useQuery("settings:player", () => api.playerPrefs(), { maxAgeMs: 60_000 });
  const [autoSkip, setAutoSkip] = useState<boolean | null>(null);
  const [autoplay, setAutoplay] = useState<boolean | null>(null);

  useEffect(() => {
    if (player.data) {
      setAutoSkip((value) => value ?? player.data!.autoSkipIntro);
      setAutoplay((value) => value ?? player.data!.autoplayNextEpisode);
    }
  }, [player.data]);

  useEffect(() => {
    applyPrefsToDocument(prefs);
  }, [prefs]);

  return (
    <Screen>
      <AppBar title="Ayarlar" back />

      <Section title="Görünüm">
        <div className="setting">
          <span>Tema</span>
          <div className="chips chips--wrap">
            {(["dark", "amoled", "light"] as const).map((theme) => (
              <Chip key={theme} active={prefs.theme === theme} onClick={() => updatePrefs({ theme })}>
                {theme === "dark" ? "Koyu" : theme === "amoled" ? "OLED" : "Açık"}
              </Chip>
            ))}
          </div>
        </div>
        <div className="setting">
          <span>Vurgu rengi</span>
          <div className="chips chips--wrap">
            {ACCENT_HUES.map((hue) => (
              <button
                key={hue}
                type="button"
                className={prefs.accentHue === hue ? "swatch is-active press" : "swatch press"}
                style={{ background: `oklch(0.66 0.18 ${hue})` }}
                aria-label={`Vurgu tonu ${hue}`}
                onClick={() => updatePrefs({ accentHue: hue })}
              >
                {prefs.accentHue === hue ? <Check size={13} /> : null}
              </button>
            ))}
          </div>
        </div>
        <div className="setting">
          <span>Yazı boyutu</span>
          <div className="chips chips--wrap">
            {(["small", "normal", "large"] as const).map((scale) => (
              <Chip key={scale} active={prefs.fontScale === scale} onClick={() => updatePrefs({ fontScale: scale })}>
                {scale === "small" ? "Küçük" : scale === "normal" ? "Normal" : "Büyük"}
              </Chip>
            ))}
          </div>
        </div>
        <div className="setting">
          <span>Hareket azalt</span>
          <Toggle label="Hareketi azalt" checked={prefs.motion === "calm"} onChange={(next) => updatePrefs({ motion: next ? "calm" : "full" })} />
        </div>
      </Section>

      <Section title="Oynatıcı (hesap)">
        {player.error ? <ErrorState error={player.error} onRetry={player.refresh} /> : null}
        <div className="setting">
          <span>Açılışı otomatik atla</span>
          <Toggle
            label="Açılışı otomatik atla"
            checked={autoSkip ?? false}
            onChange={(next) => {
              setAutoSkip(next);
              void apiWrite.setPlayerPrefs({ autoSkipIntro: next });
            }}
          />
        </div>
        <div className="setting">
          <span>Sonraki bölümü otomatik aç</span>
          <Toggle
            label="Sonraki bölümü otomatik aç"
            checked={autoplay ?? false}
            onChange={(next) => {
              setAutoplay(next);
              void apiWrite.setPlayerPrefs({ autoplayNextEpisode: next });
            }}
          />
        </div>
      </Section>

      <Section title="Gizlilik (hesap)">
        {privacy.error ? <ErrorState error={privacy.error} onRetry={privacy.refresh} /> : null}
        <div className="setting">
          <span>
            Gizli hesap
            <small className="muted">Yalnızca onayladığın kişiler profilinizi görür.</small>
          </span>
          <Toggle
            label="Gizli hesap"
            checked={privacy.data?.isPrivate ?? false}
            onChange={(next) => {
              void apiWrite.setPrivacy(next).then(() => {
                privacy.refresh();
              });
            }}
          />
        </div>
        {privacy.data && privacy.data.pendingRequests > 0 ? (
          <p className="muted">{privacy.data.pendingRequests} bekleyen takip isteği var.</p>
        ) : null}
        <div className="setting">
          <span>
            18+ içerikler
            <small className="muted">Yaş doğrulaması sunucuda yapılır; uygulama karar vermez.</small>
          </span>
          <Toggle
            label="18+ içerikler"
            checked={false}
            onChange={(next) => void apiWrite.setAdultContent(next).catch(() => undefined)}
          />
        </div>
      </Section>

      <Section title="Sunucu">
        <div className="setting setting--stack">
          <span>
            <Server size={15} /> Site adresi
            <small className="muted">Uygulama tüm verileri bu sunucudan okur. Değiştirirsen yeniden giriş gerekir.</small>
          </span>
          <div className="field__row">
            <input value={server} onChange={(event) => setServer(event.target.value)} inputMode="url" aria-label="Sunucu adresi" />
            <button
              type="button"
              className="btn btn--ghost press"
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
        </div>
      </Section>

      <Section title="Veri">
        <div className="setting">
          <span>
            Arama geçmişi
            <small className="muted">{prefs.searchHistory.length} kayıt (cihazda)</small>
          </span>
          <button type="button" className="btn btn--ghost press" onClick={clearSearchHistory} disabled={prefs.searchHistory.length === 0}>
            Temizle
          </button>
        </div>
        <div className="setting">
          <span>
            <ShieldCheck size={15} /> Hesap
          </span>
          <Link to="/profil" className="btn btn--ghost press">
            Profile git
          </Link>
        </div>
      </Section>

      <button type="button" className="btn btn--danger btn--block press" onClick={() => void logout()}>
        <LogOut size={16} /> Çıkış yap
      </button>

      <p className="footnote">SerialAnime uygulaması · site ile aynı hesap ve veriler</p>
    </Screen>
  );
}
