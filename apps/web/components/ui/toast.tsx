"use client";

import { Toast as BaseToast } from "@base-ui/react/toast";
import { CheckCircle2, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { cn } from "@/lib/core/cn";

/* ---------------------------------------------------------------------------
   Bildirimler (toast).

   Base UI Toast primitifi üzerine ince bir katman: canlı bölge, otomatik kapanma,
   kaydırarak kapatma ve odak davranışı primitiften gelir; görünüm burada kurulur.
   Sunucu bileşenleri toast çağıramaz — sunucu kaynaklı geri bildirim `Callout` ile
   verilir. Mobilde yığın alt çubuğun üstünde durur ki gezinmeyi kapatmasın.
   --------------------------------------------------------------------------- */

export type ToastTone = "info" | "success" | "danger";

interface ToneStyle {
  icon: LucideIcon;
  /** İkon kutusunun tonu ve şerit rengi: anlamı renk taşır. */
  accent: string;
  tile: string;
  label: string;
}

const TONES: Record<ToastTone, ToneStyle> = {
  info: {
    icon: Info,
    accent: "before:bg-primary/70",
    tile: "bg-primary/10 text-primary",
    label: "Bilgi",
  },
  success: {
    icon: CheckCircle2,
    accent: "before:bg-success",
    tile: "bg-success/15 text-success",
    label: "Tamamlandı",
  },
  danger: {
    icon: TriangleAlert,
    accent: "before:bg-destructive",
    tile: "bg-destructive/12 text-destructive",
    label: "Bir sorun var",
  },
};

type ToastObject = ReturnType<typeof BaseToast.useToastManager>["toasts"][number];

function toneOf(toast: ToastObject): ToastTone {
  return toast.type === "danger" || toast.type === "success" ? toast.type : "info";
}

function ToastItem({ toast }: { toast: ToastObject }) {
  const tone = toneOf(toast);
  const { icon: Icon, accent, tile, label } = TONES[tone];

  return (
    <BaseToast.Root
      toast={toast}
      swipeDirection={["right", "down"]}
      className={cn(
        "relative flex w-full min-w-0 items-start gap-3 overflow-hidden rounded-surface border border-border/80",
        "bg-popover/95 p-3 pl-3.5 text-popover-foreground shadow-float backdrop-blur-md",
        // Sol şerit: tonun rengi.
        "before:absolute before:inset-y-0 before:left-0 before:w-1 before:content-['']",
        accent,
        "transition-[transform,opacity] duration-200 ease-out",
        "data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0",
        "data-[ending-style]:translate-y-1 data-[ending-style]:opacity-0",
        "data-[limited]:hidden",
      )}
    >
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-control", tile)} aria-hidden="true">
        <Icon className="size-[1.1rem]" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <BaseToast.Title className="mt-0.5 text-sm font-semibold leading-snug" />
        <BaseToast.Description className="mt-0.5 text-[0.8rem] leading-relaxed text-muted-foreground" />
      </div>
      <BaseToast.Close
        aria-label="Bildirimi kapat"
        className="press -mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" aria-hidden="true" />
      </BaseToast.Close>
    </BaseToast.Root>
  );
}

function ToastList() {
  const { toasts } = BaseToast.useToastManager();
  return (
    <>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </>
  );
}

interface ToastProviderProps {
  children: ReactNode;
}

/** Kök yerleşimde bir kez sarılır; alt ağaç `useToast` ile bildirim gönderir. */
export function ToastProvider({ children }: ToastProviderProps) {
  return (
    <BaseToast.Provider timeout={6000} limit={3}>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom,0px)+0.75rem)] z-[80] flex flex-col items-stretch gap-2 outline-none sm:right-6 sm:left-auto sm:w-[22rem] lg:bottom-6">
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}

interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  /** 0 verilirse kendiliğinden kapanmaz. */
  timeout?: number;
}

interface ToastApi {
  show: (options: ToastOptions) => string;
}

/** Bildirim göndermek için: `const toast = useToast(); toast.show({ title: "Kaydedildi" })`. */
export function useToast(): ToastApi {
  const manager = BaseToast.useToastManager();

  return useMemo(
    () => ({
      show: ({ title, description, tone = "info", timeout }: ToastOptions) =>
        manager.add({
          title,
          description,
          type: tone,
          // Hata yüksek öncelikle duyurulur; bilgi ve başarı bekleyen sırada okunur.
          priority: tone === "danger" ? "high" : "low",
          ...(timeout === undefined ? {} : { timeout }),
        }),
    }),
    [manager],
  );
}
