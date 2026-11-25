import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Panel } from "@/components/ui/kit";
import { cn } from "@/lib/core/cn";

interface AdminSectionProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  /** İçeriğin kendi dolgusu varsa (ör. tablo) kapatılır. */
  padded?: boolean;
  className?: string;
}

/** Yönetim panelinde her araç bloğu aynı başlık/dolgu düzenini kullanır. */
export function AdminSection({ title, description, icon: Icon, action, children, padded = true, className }: AdminSectionProps) {
  return (
    <Panel padded={false} className={cn("overflow-hidden", className)}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-foreground/10 px-4 py-3">
        {Icon ? (
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-foreground/12 bg-foreground/5 text-foreground">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <h2 className="screen-head leading-tight">{title}</h2>
          {description ? <p className="mt-0.5 text-[0.78rem] leading-relaxed text-muted-foreground">{description}</p> : null}
        </div>
        {action ? <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div> : null}
      </header>
      <div className={padded ? "p-4" : undefined}>{children}</div>
    </Panel>
  );
}
