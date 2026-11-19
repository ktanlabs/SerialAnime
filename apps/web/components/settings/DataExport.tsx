import { Download } from "lucide-react";

/**
 * Hesap verisi indirme. Bağlantı doğrudan uca gider: tarayıcı dosyayı kendisi indirir,
 * istemci tarafında veri tutulmaz.
 */
export function DataExport() {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Profil bilgilerin, kütüphanen, listelerin, izleme ilerlemen, gönderilerin, yorumların,
        takip listen ve rozetlerin tek bir JSON dosyasında indirilir. Dosya kişisel veri içerir;
        paylaşmadan önce içeriğini gözden geçir.
      </p>
      <a
        href="/api/account/export"
        download
        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
      >
        <Download className="size-4" aria-hidden="true" />
        JSON olarak indir
      </a>
      <p className="text-xs text-muted-foreground">
        Dosya isteğe göre üretilir; bu sayfada saklanmaz.
      </p>
    </div>
  );
}
