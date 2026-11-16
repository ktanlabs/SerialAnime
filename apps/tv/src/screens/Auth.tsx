import { useState } from "react";
import { ApiError, bumpSession, DEFAULT_SERVER, normalizeBase, resetSessionCache, setApiBase, signInWithEmail, useApiBase } from "@serialanime/app-core";

/**
 * TV girişi: Android TV'de bir metin alanı odaklandığında kumanda klavyesi açılır.
 * Sunucu adresi varsayılan olarak sitenin adresidir; farklı bir dağıtım için değiştirilebilir.
 */
export function TvAuth() {
  const currentBase = useApiBase();
  const [server, setServer] = useState(currentBase || DEFAULT_SERVER);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const base = normalizeBase(server);
    if (!base) {
      setError("Sunucu adresi gerekli.");
      return;
    }
    if (base !== currentBase) setApiBase(base);
    setBusy(true);
    try {
      await signInWithEmail(email.trim(), password);
      resetSessionCache();
      bumpSession();
    } catch (value) {
      setError(
        value instanceof ApiError
          ? value.code === "network"
            ? "Sunucuya ulaşılamadı. Adresi kontrol et."
            : `Giriş yapılamadı (${value.code}).`
          : "Giriş yapılamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tv-auth">
      <div className="tv-auth__brand">
        <span className="tv-splash__mark" aria-hidden="true">SA</span>
        <h1>SerialAnime TV</h1>
        <p>Sitedeki hesabınla giriş yap. Kitaplığın, ilerlemen ve topluluk aynı sunucudan gelir.</p>
      </div>
      <form className="tv-auth__form" onSubmit={submit}>
        <label>
          <span>E-posta</span>
          <input
            data-focusable
            data-autofocus
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ornek@eposta.com"
            required
          />
        </label>
        <label>
          <span>Şifre</span>
          <input
            data-focusable
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            required
          />
        </label>
        <label>
          <span>Sunucu</span>
          <input data-focusable value={server} onChange={(event) => setServer(event.target.value)} inputMode="url" placeholder={DEFAULT_SERVER} />
        </label>
        {error ? <p className="tv-auth__error">{error}</p> : null}
        <button type="submit" data-focusable className="tv-btn tv-btn--primary tv-btn--wide" disabled={busy}>
          {busy ? "Giriş yapılıyor…" : "Giriş yap"}
        </button>
        <p className="tv-auth__hint">Kayıt ve şifre sıfırlama işlemleri siteden yapılır; aynı hesap burada geçerlidir.</p>
      </form>
    </div>
  );
}
