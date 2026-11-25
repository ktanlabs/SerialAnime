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
      className="press absolute left-3 top-3 inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-black/45 pl-2.5 pr-3 text-[0.8125rem] font-semibold text-white backdrop-blur-md hover:bg-black/60"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Geri
    </button>
  );
}
