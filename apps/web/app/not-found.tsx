import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <h1 className="font-display text-3xl font-bold tracking-tight">Sayfa bulunamadı</h1>
      <p className="text-muted">Aradığın adres taşınmış ya da hiç var olmamış olabilir.</p>
      <Link
        href="/"
        className="mt-2 inline-flex h-12 items-center rounded-full bg-accent px-6 font-semibold text-accent-fg"
      >
        Ana sayfaya dön
      </Link>
    </div>
  );
}
