import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Server } from "lucide-react";
import {
  ApiError,
  normalizeBase,
  requestPasswordReset,
  resetSessionCache,
  setApiBase,
  signInWithEmail,
  signUpWithEmail,
  useApiBase,
  bumpSession,
  DEFAULT_SERVER,
} from "@serialanime/app-core";
import { LogoMark } from "../components/LogoMark";

type Mode = "login" | "register" | "forgot";

const SERVER_HINT = "Sitenin adresi. Uygulama tüm verileri bu sunucudan okur (aynı hesaplar, aynı kütüphane).";

/**
 * Giriş/kayıt ekranı. Uygulama sitenin kendi Better Auth uçlarına bağlanır; sunucu adresi
 * ilk açılışta burada belirlenir ve Ayarlar'dan değiştirilebilir.
 */
export function AuthScreen() {
  const currentBase = useApiBase();
  const [mode, setMode] = useState<Mode>("login");
  const [server, setServer] = useState(currentBase || DEFAULT_SERVER);
  const [showServer, setShowServer] = useState(!currentBase);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function message(value: unknown): string {
    if (value instanceof ApiError) {
      const map: Record<string, string> = {
        network: "Sunucuya ulaşılamadı. Adresi kontrol et.",
        invalid_credentials: "E-posta veya şifre hatalı.",
        invalid_email_or_password: "E-posta veya şifre hatalı.",
        user_not_found: "Bu e-posta ile hesap yok.",
        email_not_verified: "Önce e-postanı doğrula (gelen kutuna bak).",
        signup_disabled: "Yeni kayıtlar sitede kapalı.",
        username_taken: "Bu kullanıcı adı alınmış.",
        invalid_username: "Kullanıcı adı yalnızca harf, rakam ve alt çizgi içerebilir.",
        password_too_short: "Şifre en az 8 karakter olmalı.",
        invalid_body: "Bilgiler eksik ya da hatalı.",
      };
      return map[value.code] ?? `İşlem tamamlanamadı (${value.code}).`;
    }
    return value instanceof Error ? value.message : "Bilinmeyen hata.";
  }

  function persistServer(): boolean {
    const base = normalizeBase(server);
    if (!base) {
      setError("Sunucu adresi gerekli.");
      return false;
    }
    if (base !== currentBase) setApiBase(base);
    return true;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!persistServer()) return;
    setBusy(true);
    try {
      if (mode === "forgot") {
        await requestPasswordReset(email.trim());
        setNotice("Sıfırlama bağlantısı gönderildi. E-postandaki bağlantıyı tarayıcıda aç.");
      } else if (mode === "register") {
        await signUpWithEmail({ email: email.trim(), password, name: name.trim(), username: username.trim(), birthDate });
        resetSessionCache();
        bumpSession();
      } else {
        await signInWithEmail(email.trim(), password);
        resetSessionCache();
        bumpSession();
      }
    } catch (value) {
      setError(message(value));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth__brand">
        <LogoMark size={64} />
        <h1>SerialAnime</h1>
        <p>Animeyi takip et, kitaplığını ve topluluğu cebinde taşı.</p>
      </div>

      <form className="auth__form" onSubmit={submit}>
        <div className="auth__tabs" role="tablist">
          {(
            [
              ["login", "Giriş"],
              ["register", "Kayıt"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              className={mode === value ? "auth__tab is-active" : "auth__tab"}
              onClick={() => {
                setMode(value);
                setError(null);
                setNotice(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "register" ? (
          <>
            <label className="field">
              <span>Görünen ad</span>
              <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required minLength={2} placeholder="Adın" />
            </label>
            <label className="field">
              <span>Kullanıcı adı</span>
              <input
                value={username}
                onChange={(event) => setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                autoComplete="username"
                required
                minLength={3}
                maxLength={20}
                placeholder="ornek_kullanici"
              />
            </label>
          </>
        ) : null}

        <label className="field">
          <span>E-posta</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            required
            placeholder="ornek@eposta.com"
          />
        </label>

        {mode !== "forgot" ? (
          <label className="field">
            <span>Şifre</span>
            <span className="field__row">
              <input
                type={reveal ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                required
                minLength={8}
                placeholder="En az 8 karakter"
              />
              <button type="button" className="icon-btn press" aria-label={reveal ? "Şifreyi gizle" : "Şifreyi göster"} onClick={() => setReveal(!reveal)}>
                {reveal ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>
        ) : null}

        {mode === "register" ? (
          <label className="field">
            <span>Doğum tarihi</span>
            <input type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} required max="2014-12-31" />
            <small className="muted">Yaş sınırı ve 18+ içerik ayarları bu tarihe göre belirlenir (site ile aynı kural).</small>
          </label>
        ) : null}

        <button type="button" className="auth__server-toggle" onClick={() => setShowServer((value) => !value)}>
          <Server size={14} /> Sunucu: {normalizeBase(server) || "seçilmedi"}
        </button>

        {showServer ? (
          <label className="field">
            <span>Sunucu adresi</span>
            <input value={server} onChange={(event) => setServer(event.target.value)} inputMode="url" placeholder={DEFAULT_SERVER} />
            <small className="muted">{SERVER_HINT}</small>
          </label>
        ) : null}

        {error ? <p className="auth__error" role="alert">{error}</p> : null}
        {notice ? <p className="auth__notice" role="status">{notice}</p> : null}

        <button type="submit" className="btn btn--primary btn--block press" disabled={busy}>
          {busy ? "İşleniyor…" : mode === "register" ? "Hesap oluştur" : mode === "forgot" ? "Sıfırlama bağlantısı gönder" : "Giriş yap"}
          {!busy ? <ArrowRight size={16} /> : null}
        </button>

        <button type="button" className="auth__link" onClick={() => { setMode(mode === "forgot" ? "login" : "forgot"); setError(null); setNotice(null); }}>
          {mode === "forgot" ? "Girişe dön" : "Şifremi unuttum"}
        </button>

        <p className="auth__legal">
          Devam ederek sitenin <a href={`${normalizeBase(server)}/kullanim-kosullari`} target="_blank" rel="noreferrer">kullanım koşullarını</a> ve{" "}
          <a href={`${normalizeBase(server)}/gizlilik`} target="_blank" rel="noreferrer">gizlilik politikasını</a> kabul edersin.
        </p>
      </form>
    </div>
  );
}
