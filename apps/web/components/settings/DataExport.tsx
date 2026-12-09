import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/core/cn";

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
        className={cn(buttonVariants({ size: "default" }), "gap-1.5 text-sm transition-opacity")}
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
