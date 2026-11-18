import { redirect } from "next/navigation";

export const dynamic = "force-static";

/**
 * TV görünümü artık sitede değil, uygulamada.
 *
 * Televizyonda açılan yüzey Android uygulamasının içinde: uygulama TV'de açıldığını anlar,
 * kumanda odaklı arayüzü açar ve ilk ekranda QR ile telefon eşleştirmesi ister. Eski
 * `/tv` bağlantıları (imleçler, paylaşılmış adresler) kırılmasın diye burada indirme
 * sayfasına yönlendirilir.
 */
export default function TvPage() {
  redirect("/uygulama-indir");
}
