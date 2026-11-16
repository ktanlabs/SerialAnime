import type { ReactNode } from "react";

export function Chip({
  children,
  active,
  onClick,
  outline,
  title,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  outline?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      className={["chip", outline ? "chip--outline" : "", "press", "tv-focus"].filter(Boolean).join(" ")}
      aria-pressed={active ? "true" : "false"}
      onClick={onClick}
      title={title}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label ?? "İlerleme"}>
      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon ? <div aria-hidden="true">{icon}</div> : null}
      <strong>{title}</strong>
      {description ? <span style={{ maxWidth: "26ch", fontSize: "0.86rem" }}>{description}</span> : null}
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
      <span className="tabular" style={{ fontSize: "1.35rem", fontWeight: 750, letterSpacing: "-0.03em" }}>{value}</span>
      <span className="eyebrow" style={{ fontSize: "0.66rem" }}>{label}</span>
      {hint ? <span className="muted" style={{ fontSize: "0.7rem" }}>{hint}</span> : null}
    </div>
  );
}
