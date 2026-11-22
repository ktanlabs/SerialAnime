# ADR 0024 — Kütüphane değerlendirmesi ve bağımlılık politikası

- Durum: kabul edildi
- Tarih: 2026-11-22
- Faz: 1 (talimat §4 "gerekli kütüphaneleri değerlendir", §23.9)

## Bağlam

Talimat, UI ve animasyon kütüphanelerinin araştırılmasına izin veriyor ama her paketin
**gerçekten değer kattığında** eklenmesini, bakımsız/büyük/uyumsuz bağımlılıklardan
kaçınılmasını istiyor. Mevcut yığın:

| Paket                                       | Sürüm   | Ne için                                                          | Değerlendirme                                                 |
| ------------------------------------------- | ------- | ---------------------------------------------------------------- | ------------------------------------------------------------- |
| `next` / `react`                            | 16 / 19 | uygulama çatısı                                                  | zorunlu                                                       |
| `tailwindcss` + `@tailwindcss/postcss`      | 4       | stil motoru                                                      | zorunlu; tokenlar `@theme inline` ile                         |
| `@base-ui/react`                            | 1.9     | erişilebilir primitifler (button, input, switch, toast, dialog…) | **kalıyor**; tek primitif kaynağı                             |
| `@radix-ui/react-dialog`                    | 1.x     | `Sheet` (odak tuzağı, Esc, `aria-modal`)                         | **kalıyor**; Base UI Dialog'a taşınması Faz 2 sonrası ayrı iş |
| `class-variance-authority`                  | 0.7     | varyant tanımları                                                | kalıyor, küçük ve yeterli                                     |
| `lucide-react`                              | 0.400   | ikon seti                                                        | kalıyor                                                       |
| `next-themes`                               | 0.4     | tema (light/dark/amoled)                                         | kalıyor                                                       |
| `hls.js`                                    | 1.7     | oynatıcı akışı                                                   | kalıyor                                                       |
| `qrcode`                                    | 1.5     | TV eşleştirme                                                    | kalıyor                                                       |
| `tw-animate-css`                            | 1.4     | shadcn animasyon yardımcıları                                    | kalıyor; kendi keyframe'lerimizle sınırlı                     |
| `better-auth`, `drizzle`, `@neondatabase/*` | —       | kimlik ve veri                                                   | kalıyor                                                       |

Render maliyeti olan tek "ağır" paket `hls.js` ve oynatıcı dışında yüklenmiyor.

## Karar

1. **Faz 1 ve Faz 2'de yeni runtime bağımlılığı eklenmiyor.** İhtiyaç duyulan her şey mevcut
   primitiflerle karşılanıyor; eksik olan tek zorunlu bileşen (toast) `@base-ui/react/toast`
   ile yazıldı.
2. **Kural:** Yeni bir runtime bağımlılık ancak (a) mevcut primitifle makul olmayan bir
   çabayla çözülemeyen bir ihtiyaç, (b) aktif bakım, (c) gzip'te ölçülmüş boyut ve (d) bu
   ADR'ye ek bir kayıt ile eklenir. Değerlendirme ölçütleri: erişilebilirlik, RSC/`"use client"`
   uyumu, tema tokenlarıyla uyum, bundle boyutu, lisans, bakım sıklığı.
3. Animasyon **CSS ile** yapılır (`transform` + `opacity`, `animation-timeline`). JS animasyon
   motoru eklenmez.

## Alternatifler (değerlendirildi, seçilmedi)

| Aday                                            | Neden değil                                                                                                                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sonner` (toast)                                | Base UI 1.9 zaten Toast içeriyor; ikinci bir bildirim katmanı stil ve erişilebilirlik tekrarı olurdu. Yeni paket ~10 KB.                                                                                 |
| `framer-motion` / `motion`                      | Sayfa geçişi, çekmece ve raf animasyonları CSS ile karşılanıyor; `transform` kalıcı bırakıldığında `position: fixed` kırılması yaşandı (ADR 0021). Paket 30–40 KB ve RSC sınırlarında ek istemci yüzeyi. |
| `@radix-ui/*` tam seti                          | Yalnızca Dialog kullanılıyor; Base UI aynı işi yapıyor. İki primitif ailesini birlikte büyütmek bakım yükü.                                                                                              |
| `react-hook-form` + `zod`                       | Formlar az alanlı ve çoğu tek adımlı; doğrulama sunucuda (`packages/shared` sözleşmeleri) zaten var. İstemci tarafı şema kütüphanesi ikinci bir doğruluk kaynağı yaratırdı.                              |
| `zustand` / `jotai`                             | Durum sunucu bileşenlerinde ve URL'de; istemci durumu yerel `useState` ile yönetiliyor. Global store ihtiyacı yok.                                                                                       |
| `swiper` / `embla-carousel`                     | Raflar `.rail` (CSS `scroll-snap`) ile çalışıyor; dokunma ve klavye davranışı yerel. Ek 15–40 KB gereksiz.                                                                                               |
| `@tanstack/react-query`                         | Veri erişimi RSC + `fetch` + sunucu eylemleriyle; önbellek Next'e ait. İstemci önbelleği ikinci bir tutarlılık katmanı olurdu.                                                                           |
| `@headlessui/react`                             | Base UI aynı primitifleri daha geniş setle sağlıyor.                                                                                                                                                     |
| Grafik/animasyon kütüphaneleri (GSAP, Three.js) | Talimat "gereksiz büyük animasyon kütüphaneleri ekleme" diyor; mevcut süsler CSS ile üretiliyor.                                                                                                         |
| `shadcn` CLI                                    | Yalnızca `components.json` şeması ve `npx shadcn` akışı için duruyor; runtime'a girmiyor.                                                                                                                |

## Sonuçlar

- Olumlu: paket sayısı sabit, ilk yükleme maliyeti artmadı, erişilebilirlik tek primitif
  ailesinden geliyor, tasarım tokenları tek kaynak.
- Olumsuz: bazı hazır çözümler (sürükle-bırak sıralama, sanal liste) gerektiğinde elle
  yazılacak. Ölçüm: katalog ızgarası sayfalı, akış imleçli; sanal liste şu an gerekmiyor.
- Takip: `@radix-ui/react-dialog` → Base UI Dialog geçişi ve `Sheet`'in tek primitife
  bağlanması Faz 3'te değerlendirilecek; o zamana kadar iki paket bilinçli olarak birlikte.
