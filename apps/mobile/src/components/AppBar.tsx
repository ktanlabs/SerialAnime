import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

export interface AppBarProps {
  title?: string;
  subtitle?: string;
  back?: boolean;
  /** Başlığın yerine geçen özel içerik (ör. sekme başlığı + arama). */
  leading?: ReactNode;
  actions?: ReactNode;
}

/** Üst çubuk: geri düğmesi, başlık ve eylemler. İçerik kaydırılırken sabit kalır. */
export function AppBar({ title, subtitle, back = false, leading, actions }: AppBarProps) {
  const navigate = useNavigate();
  return (
    <header className="appbar">
      <div className="appbar__side">
        {back ? (
          <button type="button" className="icon-btn press" aria-label="Geri" onClick={() => navigate(-1)}>
            <ChevronLeft size={22} />
          </button>
        ) : null}
      </div>
      <div className="appbar__title">
        {leading ?? (
          <>
            {title ? <h1>{title}</h1> : null}
            {subtitle ? <p>{subtitle}</p> : null}
          </>
        )}
      </div>
      <div className="appbar__side appbar__side--end">{actions}</div>
    </header>
  );
}
