"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * Afişin üstündeki "geri" kapsülü — yayın uygulaması ekranındaki geri dönüş.
 *
 * Tarayıcı geçmişi varsa oraya döner (kullanıcı nereden geldiyse), geçmiş yoksa
 * katalog sayfasına gider. Kapsül afişin sol üstünde durur; sabit çubuklarla çakışmaz.
 */
export function BackButton() {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/anime");
  }

  return (
    <button
      type="button"
      onClick={goBack}
      className="press absolute left-2 top-2 inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-background/85 pl-2.5 pr-3 text-[0.8125rem] font-semibold text-foreground backdrop-blur-md hover:bg-accent"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Geri
    </button>
  );
}
