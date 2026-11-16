import type { ReactNode } from "react";
import { Minus, Plus, Star, X } from "lucide-react";
import { ApiError } from "@serialanime/app-core";

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={["screen", className].filter(Boolean).join(" ")}>{children}</main>;
}

export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="block">
      {title || action ? (
        <div className="block__head">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Loading({ label = "Yükleniyor…" }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/** Sunucu hatalarını Türkçe, kullanıcıya dönük mesaja çevirir. */
export function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "network":
        return "Sunucuya ulaşılamadı. Bağlantını ve sunucu adresini kontrol et.";
      case "unauthorized":
        return "Oturum sona erdi, yeniden giriş yap.";
      case "not_found":
        return "Bu kayıt bulunamadı (kaldırılmış olabilir).";
      case "muted":
        return "Bu hesap susturulmuş; yazma işlemleri kapalı.";
      case "feature_disabled":
        return "Bu özellik sitede geçici olarak kapalı.";
      case "pending":
        return "Kaynak hazırlanıyor, birkaç saniye sonra tekrar dene.";
      case "no_source":
        return "Bu bölüm için oynatılabilir kaynak yok.";
      case "age_restricted":
        return "Bu içerik yaş sınırı nedeniyle kapalı.";
      default:
        return `İşlem tamamlanamadı (${error.code}).`;
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return "Beklenmeyen bir hata oluştu.";
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="state state--error" role="alert">
      <strong>Bir aksaklık oldu</strong>
      <span>{errorText(error)}</span>
      {onRetry ? (
        <button type="button" className="btn btn--ghost press" onClick={onRetry}>
          Tekrar dene
        </button>
      ) : null}
    </div>
  );
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="sheet-layer" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-scrim" aria-label="Kapat" onClick={onClose} />
      <div className="sheet">
        <div className="sheet__head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn press" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>
        <div className="sheet__body">{children}</div>
      </div>
    </div>
  );
}

/** 0,5 adımlı 5 yıldız (site puanlamasıyla aynı: ratingHalfSteps). */
export function Stars({ value, onChange }: { value: number | null; onChange?: (next: number | null) => void }) {
  const current = value ?? 0;
  return (
    <div className="stars" role={onChange ? "radiogroup" : undefined} aria-label="Puan">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = current >= star;
        const half = !filled && current >= star - 0.5;
        return (
          <button
            key={star}
            type="button"
            className="stars__btn press"
            disabled={!onChange}
            aria-label={`${star} yıldız`}
            onClick={() => {
              if (!onChange) return;
              onChange(current === star ? null : star);
            }}
          >
            <span className={filled || half ? "stars__icon is-filled" : "stars__icon"}>
              <Star size={22} fill={filled ? "currentColor" : "none"} />
              {half ? <span className="stars__half" aria-hidden="true" /> : null}
            </span>
          </button>
        );
      })}
      <span className="stars__value">{current > 0 ? `${current.toFixed(1)} ★` : "—"}</span>
    </div>
  );
}

export function Stepper({
  value,
  min = 0,
  max,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (next: number) => void;
  label?: string;
}) {
  return (
    <div className="stepper">
      <button type="button" className="icon-btn press" aria-label="Azalt" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={16} />
      </button>
      <span className="stepper__value tabular">
        {value}
        {label ? <small> / {label}</small> : null}
      </span>
      <button type="button" className="icon-btn press" aria-label="Arttır" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={16} />
      </button>
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={checked ? "toggle is-on" : "toggle"}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function Avatar({ name, image, size = 40 }: { name: string; image?: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {image ? <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : initials || "?"}
    </span>
  );
}

/** "3 dk önce", "2 sa önce", "12 Kas" gibi kısa zaman farkı. */
export function timeAgo(iso: string): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "şimdi";
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} gün önce`;
  return new Date(then).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}
