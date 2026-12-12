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
  /** Sol kenar ve ikon rengi: anlam taşır, dolgu yapmaz. */
  accent: string;
  iconClass: string;
}

const TONES: Record<ToastTone, ToneStyle> = {
  info: { icon: Info, accent: "before:bg-border", iconClass: "text-muted-foreground" },
  success: { icon: CheckCircle2, accent: "before:bg-success", iconClass: "text-success" },
  danger: { icon: TriangleAlert, accent: "before:bg-destructive", iconClass: "text-destructive" },
};

type ToastObject = ReturnType<typeof BaseToast.useToastManager>["toasts"][number];

function toneOf(toast: ToastObject): ToastTone {
  return toast.type === "danger" || toast.type === "success" ? toast.type : "info";
}

function ToastItem({ toast }: { toast: ToastObject }) {
  const tone = toneOf(toast);
  const { icon: Icon, accent, iconClass } = TONES[tone];

  return (
    <BaseToast.Root
      toast={toast}
      swipeDirection={["right", "down"]}
      className={cn(
        "relative flex w-full min-w-0 items-start gap-2.5 overflow-hidden rounded-surface border border-border",
        "bg-popover py-3 pr-2.5 pl-3.5 text-popover-foreground shadow-[var(--shadow-md)]",
        // Sol kenar: tonu yalnızca ince bir çizgi söyler.
        "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:content-['']",
        accent,
        "transition-[transform,opacity] duration-200 ease-out",
        "data-[starting-style]:translate-y-2 data-[starting-style]:opacity-0",
        "data-[ending-style]:translate-y-1 data-[ending-style]:opacity-0",
        "data-[limited]:hidden",
      )}
    >
      <Icon className={cn("mt-0.5 size-[1.05rem] shrink-0", iconClass)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <BaseToast.Title className="text-sm leading-snug font-semibold" />
        <BaseToast.Description className="mt-0.5 text-sm leading-relaxed text-muted-foreground" />
      </div>
      <BaseToast.Close
        aria-label="Bildirimi kapat"
        className="press -mt-1 grid size-9 shrink-0 place-items-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" aria-hidden="true" />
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
