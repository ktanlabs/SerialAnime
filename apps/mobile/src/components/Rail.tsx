import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** Yatay kaydırmalı raf: başlık, "tümü" bağlantısı ve kartlar. */
export function Rail({
  title,
  actionLabel,
  actionTo,
  children,
}: {
  title: string;
  actionLabel?: string;
  actionTo?: string;
  children: ReactNode;
}) {
  return (
    <section className="rail">
      <div className="rail__head">
        <h2>{title}</h2>
        {actionLabel && actionTo ? (
          <Link className="rail__action" to={actionTo}>
            {actionLabel}
          </Link>
        ) : null}
      </div>
      <div className="rail__track">{children}</div>
    </section>
  );
}
