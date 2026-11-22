# SerialAnime Tasarım Sistemi

- Durum: YÜRÜRLÜKTE (Faz 1 teslimi, talimat §4 ve §21)
- Son güncelleme: 2026-11-22
- Kaynak kod: `apps/web/app/globals.css` (belirteçler), `apps/web/components/ui/` (bileşenler),
  `apps/web/components/shell/` (kabuk)

Bu doküman süsleme rehberi değil, **tek kaynak sözleşmesidir**: bir ekranı ya da bileşeni
değiştiren kişi önce buradaki tokenları ve kuralları kullanır. Yeni bir görsel değer
(renk, yarıçap, gölge, süre) eklemek gerekiyorsa önce burada tanımlanır, sonra kodda kullanılır.

---

## 1. İlkeler

1. **Mobil önce.** Ölçekler 320 px'ten başlar; her artış `sm:`, `md:`, `lg:` ile eklenir.
   Masaüstü, mobilin büyütülmüş hâli değil, kendi yerleşimine sahiptir (yan menü, iki kolon).
2. **Editoryal ritim.** Sayfalar kart yığını değil, numaralı bölümlerden oluşan bir dergi gibi
   okunur: `Page` → `PageHeader` → `SectionBlock` (01, 02, …) → `SplitLayout` (ADR 0019/0020).
3. **Renk anlam taşır, süslemez.** Vurgu rengi eylemi, `sakura` beğeni/marka, `mikan` uyarıyı,
   `success` olumluyu gösterir. Bölüm kimlik renkleri yalnızca ince kural ve sıra numarasında
   görünür; dolgu ve neon çerçeve yok.
4. **Sakin hareket.** Animasyon yalnızca `transform` ve `opacity` üzerinde çalışır; düzen
   kaydırmaz. `prefers-reduced-motion` ve "Sakin" tercihi hareketi fiilen kapatır.
5. **Görünen her öğe çalışır.** Buton, sekme, süzgeç ve menü gerçek istek atar; sahte durum
   yoktur (talimat §20).

---

## 2. Dosya haritası

| Katman                                                             | Dosya                             |
| ------------------------------------------------------------------ | --------------------------------- |
| Belirteçler, tema blokları, hareket                                | `apps/web/app/globals.css`        |
| Kök yerleşim, font yüklemesi, tema betiği                          | `apps/web/app/layout.tsx`         |
| Sayfa yapı taşları (`Page`, `SectionBlock`, `Panel`…)              | `apps/web/components/ui/kit.tsx`  |
| Primitifler (button, card, badge, input, skeleton, sheet, toast)   | `apps/web/components/ui/*.tsx`    |
| Kabuk (üst çubuk, alt çubuk, yan menü, mega menü, arama, bildirim) | `apps/web/components/shell/`      |
| Tema sağlayıcı ve düğmesi                                          | `apps/web/components/theme/`      |
| Görünüm tercihleri (vurgu, yarıçap, yazı, hareket)                 | `apps/web/lib/core/appearance.ts` |

Bileşen kütüphanesi bilinçli olarak `apps/web/components/ui` altındadır: tek tüketici web
uygulamasıdır ve Next.js `"use client"` sınırları paketler arası taşınmaya uygun değildir.
Mobil/TV istemcileri aynı _kararları_ (token adları, ölçüler, durumlar) kopyalar; kod paylaşımı
gerekirse ayrı ADR ile açılır.

---

## 3. Renk

Renkler OKLCH'dir (algısal eşit aralık, geniş gam). Her tema aynı token adlarını doldurur;
bileşenler yalnızca semantik adı bilir (`bg-card`, `text-muted-foreground`, `border`).

### 3.1 Çekirdek tokenlar (açık tema)

| Token                              | Değer                                        | Kullanım                    |
| ---------------------------------- | -------------------------------------------- | --------------------------- |
| `--background`                     | `oklch(0.994 0.001 265)`                     | sayfa zemini                |
| `--foreground`                     | `oklch(0.19 0.012 265)`                      | gövde metni                 |
| `--card`                           | `oklch(1 0 0)`                               | kart/panel yüzeyi           |
| `--popover`                        | `oklch(1 0 0)`                               | menü, açılır katman         |
| `--muted`                          | `oklch(0.962 0.004 265)`                     | ikincil yüzey, iskelet      |
| `--muted-foreground`               | `oklch(0.502 0.014 265)`                     | açıklama, etiket (AA)       |
| `--primary`                        | `oklch(0.52 0.19 var(--accent-h))`           | birincil eylem              |
| `--primary-hover`                  | `oklch(0.47 0.19 var(--accent-h))`           | birincil eylem hover        |
| `--primary-foreground`             | `oklch(0.995 0 0)`                           | birincil dolgu üstü metin   |
| `--accent`                         | `oklch(0.955 0.014 var(--accent-h))`         | seçili çip, vurgu zemini    |
| `--accent-foreground`              | `oklch(0.36 0.1 var(--accent-h))`            | vurgu zemini üstü metin     |
| `--destructive`                    | `oklch(0.575 0.2 27)`                        | silme, hata                 |
| `--border` / `--input`             | `oklch(0.912 0.005 265)`                     | çizgi, alan kenarı          |
| `--ring`                           | `oklch(0.62 0.15 var(--accent-h))`           | odak halkası                |
| `--line-strong`                    | `oklch(0.845 0.008 265)`                     | hover kenarı                |
| `--success`                        | `oklch(0.56 0.12 158)`                       | tamamlandı, olumlu          |
| `--sakura` / `--sakura-foreground` | `oklch(0.56 0.19 5)` / beyaz                 | marka, beğeni               |
| `--mikan` / `--mikan-ink`          | `oklch(0.7 0.15 70)` / `oklch(0.56 0.15 70)` | uyarı dolgusu / uyarı metni |

`--accent-h` tek bir açıdır (varsayılan 258). Kullanıcı Ayarlar → Görünüm'den vurgu rengini
değiştirdiğinde yalnızca bu değişken yazılır; `primary`, `accent`, `ring`, `accent-foreground`
kendiliğinden türetilir. Bu yüzden hiçbir bileşen sabit bir vurgu rengi yazmaz.

### 3.2 Temalar

| Tema   | Seçici                  | Fark                                                                       |
| ------ | ----------------------- | -------------------------------------------------------------------------- |
| Açık   | `:root`                 | varsayılan                                                                 |
| Koyu   | `[data-theme="dark"]`   | yüzeyler 0.15–0.23, `--primary` 0.72                                       |
| AMOLED | `[data-theme="amoled"]` | koyu bloğun üstüne yalnızca yüzeyler: `--background` saf siyah, kart 0.115 |

Koyu tema bloğu AMOLED'i de kapsar (`[data-theme="amoled"]` seçicide ortak blok); AMOLED
yalnızca yüzeyleri ve cam zeminini ezer. Bu, siyah zemin + açık tema metni hatasını önler
(ADR 0021).

### 3.3 Kontrast kuralları

- Gövde metni 4.5:1, ≥ 24 px ya da 18.66 px kalın metin 3:1 (WCAG 2.2 AA).
- Metin olarak kullanılan renkler bu eşiğe göre seçilir: `--primary` açık temada 0.555'ten
  0.52'ye çekildi (accent-soft üstünde 4.73, sayfa zemininde 5.12, düğmede 5.40).
- **Saydamlıkla soluklaştırma yasak.** `text-muted-foreground/70`, `text-white/45` gibi
  katmanlar ölçümsüz düşüş yaratır; bunun yerine opak token kullanılır (ADR 0023).
- Afiş/görsel üstü metin ölçülemez sayılır; `gradient-veil` ile okunabilirlik gözle doğrulanır
  ve afiş değişince yeniden bakılır.

---

## 4. Tipografi

| Rol                  | Aile                                      | Sınıf / ölçek                |
| -------------------- | ----------------------------------------- | ---------------------------- |
| Gövde ve başlık      | Geist (`--font-geist`), latin + latin-ext | `font-sans`                  |
| Market isim fontları | Bebas Neue, Caveat                        | yalnız kuşanılmış kozmetikte |

Tek aile kullanılır; hiyerarşi boyut, ağırlık ve boşlukla kurulur. Türkçe karakterler için
`latin-ext` alt kümesi zorunludur.

| Kullanım             | Sınıf                                                                | Yaklaşık   |
| -------------------- | -------------------------------------------------------------------- | ---------- |
| Sayfa başlığı (`h1`) | `text-[1.75rem] sm:text-[2.25rem] font-semibold tracking-[-0.035em]` | 28 → 36 px |
| Bölüm başlığı (`h2`) | `text-[1.12rem] sm:text-xl tracking-[-0.025em]`                      | 18 → 20 px |
| Kart başlığı         | `text-base leading-snug font-medium`                                 | 16 px      |
| Gövde                | `text-sm` / `text-[0.9rem]`                                          | 14–14.4 px |
| Açıklama             | `text-sm text-muted-foreground`                                      | 14 px      |
| Etiket/eyebrow       | `.eyebrow` (12 px, `muted-foreground`)                               | 12 px      |
| Rozet                | `text-[0.68rem]`                                                     | ~11 px     |

Kurallar:

- `body` tabanı **1 rem**; `h1–h3` `text-wrap: balance`, paragraflar `text-pretty`.
- Form alanları (`input`, `textarea`, `select`) her genişlikte **1 rem**. 16 px altı alan
  iOS Safari'de odakta sayfayı zoom'lar; bu yüzden `md:text-sm` gibi kırılımlar kullanılmaz.
- Yazı ölçeği kullanıcı tercihiyle `:root[data-font="small"|"large"]` üzerinden %93.75 / %106.25
  ölçeklenir; bileşenler px'e değil rem'e göre yazılır.

---

## 5. Boşluk, ızgara ve genişlik

- Taban birim **4 px** (Tailwind `--spacing`); tüm boşluklar 1/2/3/4/5/6/8 katlarıdır.
- `Page` dikey ritmi: `gap-6 py-5`, `sm: gap-8 py-7`.
- Sayfa genişlikleri: `narrow` = 48 rem (form/okuma), `default` = 64 rem, `wide` = 80 rem.
- Kabuk: `px-4 sm:px-6 lg:px-8`; `lg` ve üstünde içerik yan menü için `lg:pl-60` kaydırılır.
- Bölüm içi alt boşluk `gap-3`; bloklar arası `gap-6`.
- `SplitLayout`: mobilde tek kolon, `lg`'de `minmax(0,1fr) + var(--aside-w)` (varsayılan 20 rem).

---

## 6. Yarıçap, gölge, yüzey

| Token                       | Değer                       | Kullanım                 |
| --------------------------- | --------------------------- | ------------------------ |
| `--radius`                  | `0.75rem`                   | kart, panel              |
| `--radius-field`            | `calc(--radius - 0.25rem)`  | giriş alanı, küçük düğme |
| `--radius-sheet`            | `calc(--radius + 0.375rem)` | alt sayfa / çekmece      |
| `--radius-sm … --radius-xl` | türetilmiş                  | shadcn primitifleri      |

Yarıçap kullanıcı tercihiyle `data-radius="soft|sharp|round"` üzerinden büyütülür/küçültülür.

Gölge neredeyse yoktur; katmanları çizgi ayırır:

| Token         | Kullanım                   |
| ------------- | -------------------------- |
| `--shadow-sm` | kart kenarı (0 1px 2px)    |
| `--shadow-md` | yüzen katman (menü, toast) |
| `--shadow-lg` | tam ekran katman           |

Yüzey yardımcıları: `.glass` (üst çubuk: `backdrop-filter` + `--glass-bg`), `.hairline-grid`
(1 px çizgi ızgarası), `Panel` (`default` / `sunken` / `accent` tonları).

---

## 7. İkonografi

- Tek set: **lucide-react**. Boyutlar `size-3` (12), `size-4` (16), `size-[1.15rem]` (~18),
  `size-5` (20).
- Süsleme ikonları `aria-hidden="true"`; tek başına eylem taşıyan ikon düğmeleri
  `aria-label` alır (`TopNav`, `ThemeToggle`, `IconButton`).
- İkon + metin düğmelerinde ikon `data-icon` ile işaretlenirse dolgu boşlukları otomatik daralır
  (bkz. `buttonVariants`).

---

## 8. Bileşen envanteri ve durumlar

Her bileşen şu durumları tanımlar: **varsayılan · hover · focus-visible · active · disabled ·
yükleniyor · boş · hata**. Eksik durum, eksik bileşendir.

| Bileşen                      | Dosya                        | Durumlar / not                                                                                                                  |
| ---------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `Button`, `buttonVariants`   | `ui/button.tsx`              | 6 varyant (default, outline, secondary, ghost, destructive, link) × 8 boyut; `focus-visible:ring-3`; `active` 1 px aşağı        |
| `ButtonLink`                 | `ui/kit.tsx`                 | bağlantıyı düğme gibi çizer; `download` desteği                                                                                 |
| `Input`                      | `ui/input.tsx`               | 44 px yükseklik, 1 rem metin, `aria-invalid` halkası, `disabled`                                                                |
| `TextField`, `PasswordField` | `auth/fields.tsx`            | etiket + `aria-describedby` mesaj alanı; göster/gizle 44 px                                                                     |
| `Card` + parçaları           | `ui/card.tsx`                | `data-size="sm"`, gömülü resim köşeleri                                                                                         |
| `Panel`                      | `ui/kit.tsx`                 | yüzey tonları; kart dokusu                                                                                                      |
| `Badge`                      | `ui/badge.tsx`, `ui/kit.tsx` | ton: neutral/accent/success/danger                                                                                              |
| `Sheet`                      | `ui/Sheet.tsx`               | Radix Dialog: odak tuzağı, Esc, `aria-modal`, geri dönüş; `sheet-up`, `sheet-side`, `fade-scale`, `sheet-popover` animasyonları |
| `ConfirmDialog`              | `ui/ConfirmDialog.tsx`       | yıkıcı eylem onayı                                                                                                              |
| `Toast`                      | `ui/toast.tsx`               | Base UI Toast: `aria-live` (danger = `high` öncelik), 6 sn otomatik kapanma, kaydırarak kapatma, en fazla 3                     |
| `Skeleton` ailesi            | `ui/skeleton.tsx`            | metin, poster ızgarası, raf, satır listesi, sayfa                                                                               |
| `EmptyState`                 | `ui/kit.tsx`                 | ikon + başlık + açıklama + eylem                                                                                                |
| `Callout`                    | `ui/kit.tsx`                 | info/danger/success; `role="alert"` yalnızca danger                                                                             |
| `TabsNav`                    | `ui/kit.tsx`                 | bağlantı tabanlı sekme, `aria-current="page"`                                                                                   |
| `Avatar`, `Stat`             | `ui/kit.tsx`                 | baş harf yedeği; `aria-hidden`                                                                                                  |
| `Switch`                     | `ui/Switch.tsx`              | Base UI Switch                                                                                                                  |
| `IconButton`                 | `ui/IconButton.tsx`          | 40 px, `aria-label` zorunlu                                                                                                     |
| Kabuk                        | `shell/*`                    | `TopNav` (kaydırınca gizlenir), `BottomNav` (mobil 4 hedef), `SideNav` (lg), `MegaMenu`, `SearchOverlay`, `NotificationSheet`   |
| Tema                         | `theme/*`                    | `ThemeToggle` tek dokunuşla sistem → açık → koyu → AMOLED                                                                       |

### 8.1 Yeni bileşen kuralı

1. Aynı işlevi yapan eski bileşen var mı? Varsa onu genişlet; ikinci bir görünüm yaratma.
2. Durumları yaz: en az hover, focus-visible, disabled, boş, yükleniyor, hata.
3. Token kullan; sabit hex/oklch yazma.
4. Mobilde 44 px dokunma hedefi, 16 px metin.
5. Yeni bağımlılık gerekiyorsa ADR yaz (bkz. ADR 0024); primitif zaten varsa (`@base-ui/react`)
   onu kullan.

---

## 9. Hareket

| Sınıf / değişken                      | Değer                           | Kullanım                      |
| ------------------------------------- | ------------------------------- | ----------------------------- |
| `--ease-out`                          | `cubic-bezier(0.16, 1, 0.3, 1)` | tüm girişler                  |
| `.page-enter`                         | 220 ms, **yalnızca opacity**    | sayfa geçişi                  |
| `.rise-in` / `.pop-in`                | 200 / 160 ms                    | liste, açılır kutu            |
| `sheet-up`, `sheet-side`              | 220 ms açılış, 160 ms kapanış   | çekmece                       |
| `overlay`, `fade-scale`               | 140 / 130 ms                    | perde, masaüstü popover       |
| `.press`                              | `active` 0.98 ölçek             | dokunma geri bildirimi        |
| `.lift`, `.cover-zoom`, `.card-hover` | 180–420 ms                      | hover (yalnız `hover: hover`) |
| `.reveal`                             | `animation-timeline: view()`    | kaydırmayla açılan bölüm      |
| `.scroll-reveal-bar`                  | `animation-timeline: scroll()`  | mobil eylem çubuğu            |

Kurallar:

- Yalnızca `transform` ve `opacity`. `height`, `top`, `filter` ile düzen kaydıran animasyon yok.
- `transform` **kalıcı** bırakılmaz: `position: fixed` çocuklar için kapsayıcı blok yaratır
  (ADR 0021). Sayfa geçişi bu yüzden opacity-only.
- `prefers-reduced-motion` ve `data-motion="calm"` tüm süreleri 0.01 ms'e indirir.
- `animation-timeline` desteklenmiyorsa güvenli varsayılan devreye girer (öğe görünür kalır).

---

## 10. Kırılım noktaları ve responsive davranış

| Ad    | Değer   | Ne değişir                                                               |
| ----- | ------- | ------------------------------------------------------------------------ |
| —     | 320 px  | tek kolon, 4 hedefli alt çubuk, yatay raflar                             |
| `sm`  | 640 px  | iki kolonlu ızgaralar, başlık ölçeği büyür                               |
| `md`  | 768 px  | form ve kart iç boşlukları; **yazı tipi küçülmez**                       |
| `lg`  | 1024 px | yan menü (15 rem), alt çubuk gizlenir, üst çubuk yalnız arama + bildirim |
| `xl`  | 1280 px | geniş sayfalarda üçüncü kolon                                            |
| `2xl` | 1536 px | tuvaller `max-w` ile durur; içerik sonsuz genişlemez                     |

Kurallar: yatay taşma yasak (`min-w-0` ile kırp); raflar `.rail` (kaydırma çubuğu gizli,
`scroll-snap`); sabit eylem çubuğu viewport tabanına oturur, `env(safe-area-inset-*)` hesaba
katılır.

---

## 11. Erişilebilirlik sözleşmesi

- Görünür odak: `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`;
  primitiflerde ek `focus-visible:ring-3 ring-ring/50`.
- Dokunma hedefi ≥ 44 px (düğme `default` 44, `sm` 36 — yalnız masaüstü yoğun yerlerde).
- Form alanı metni ≥ 16 px; etiket her zaman bağlı (`htmlFor` / `aria-label`).
- Tek `h1`; bölümler `h2`; `aria-label` ile adlandırılmış `nav`/`section`.
- Canlı bölgeler: form hata özeti `aria-live="polite"`, `Callout danger` `role="alert"`,
  toast önceliği Base UI tarafından yönetilir.
- `alt` zorunlu; dekoratif görsel `alt=""` + `aria-hidden`.
- Saydamlıkla soluklaştırılmış metin yok (bkz. §3.3).
- Atlama bağlantısı ("İçeriğe geç") kabuğun ilk öğesidir; `main` `tabIndex={-1}`.

---

## 12. Tema altyapısı

`next-themes` + `data-theme` özniteliği. Görünüm tercihleri (`lib/core/appearance.ts`) tek bir
localStorage anahtarında tutulur ve ilk boyamadan önce `<head>` betiğiyle uygulanır:

| Tercih  | Öznitelik                    | Etki                   |
| ------- | ---------------------------- | ---------------------- |
| Tema    | `data-theme`                 | light / dark / amoled  |
| Vurgu   | `data-accent` + `--accent-h` | 10 hazır açı + özel    |
| Yarıçap | `data-radius`                | soft / sharp / round   |
| Yazı    | `data-font`                  | small / normal / large |
| Hareket | `data-motion`                | full / calm            |
| Parıltı | `data-glow`                  | on / off               |

Kurallar: tema yanıp sönmesi olmaz (betik ilk boyamadan önce çalışır); sunucu bileşenleri
tema okumaz; yalnızca CSS değişkenleri değişir, düzen yeniden hesaplanmaz.

---

## 13. Bilinen boşluklar

1. **Odak halkası kontrastı ölçülmedi.** `--ring` değerleri odak göstergesi olarak 3:1
   eşiğine göre ölçülmeli (ADR 0023'te not edildi).
2. **Afiş üstü metin** ölçülemez; yalnızca gözle doğrulanıyor.
3. **Toast yalnızca istemci tarafında.** Sunucu bileşenleri toast çağıramaz; sunucu kaynaklı
   geri bildirim `Callout`/`EmptyState` ile verilir.
4. **`Input` primitifi** bazı shadcn ekranlarında değil, uygulama kendi alan sınıflarını
   kullanıyor (`auth/fields.tsx`, süzgeçler). İkisinin tek sınıfa bağlanması Faz 3 işi.
5. **Bileşen galerisi yok.** Bileşenler yalnızca gerçek ekranlarda görünür; ayrı bir `/tasarim`
   vitrini bilinçli olarak açılmadı (kullanıcı istemedi).
