import { Skeleton } from "@/components/ui/skeleton";

/** Giriş/kayıt iskeletiyle aynı çerçeve: solda marka paneli, sağda form alanları. */
export default function Loading() {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Yükleniyor…</span>
      <div className="accent-gradient hidden lg:block" aria-hidden="true" />
      <div className="mx-auto flex w-full max-w-sm flex-col justify-center gap-3 px-5 py-10">
        <Skeleton className="h-3 w-16 rounded-full" />
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-3 w-64 max-w-full" />
        <Skeleton className="mt-4 h-11 w-full rounded-surface" />
        <Skeleton className="h-11 w-full rounded-surface" />
        <Skeleton className="h-16 w-full rounded-surface" />
        <Skeleton className="mt-2 h-12 w-full rounded-control" />
      </div>
    </div>
  );
}
