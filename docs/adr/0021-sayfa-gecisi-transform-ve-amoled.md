# ADR 0021 — Sabit konumlu çubuk, AMOLED tokenları ve yan menüde sezon kısayolu

- Durum: kabul edildi
- Tarih: 2026-11-21
- Faz: görsel kimlik / hata düzeltmesi
- İlgili: ADR 0019, ADR 0020

## Sorun 1 — Mobil eylem çubuğu sayfanın en altına yapışıyordu

Anime detayındaki mobil eylem çubuğu (`Bölümler · N. bölümü izle`) `position: fixed` ve
`bottom: calc(var(--tabbar-h) + safe-area)` ile viewport tabanına oturmalıydı. Gerçekte sayfa
sonuna kadar kaydırınca beliriyor, "Benzer animeler" kartlarının üstüne biniyordu.

Ölçüm: 390 × 844 viewport'ta çubuğun üst kenarı kaydırmadan önce **3.308 px**, kaydırdıktan sonra
**663 px**; yani viewport'un değil belgenin tabanına göre konumlanıyordu. Üst öğe
`app/template.tsx` → `.page-enter` idi ve hesaplanan transform `matrix(1, 0, 0, 1, 0, 0)`
kalıyordu.

**Neden:** CSS'te `transform` değeri `none` olmayan bir öğe, `position: fixed` çocukları için
kapsayıcı blok olur. Sayfa geçiş animasyonu `translate3d(0, 6px, 0) → translate3d(0,0,0)` ve
`animation-fill-mode: both` kullanıyordu; animasyon bitse de son karedeki kimlik matrisi kalıyor.
(Dosyada ayrıca ikinci bir `@keyframes page-enter` tanımı vardı ve transform'u geri getiriyordu.)

**Karar:** Sayfa geçişi yalnızca `opacity` kullanır. Tanım tek yerde; ikinci keyframes bloğu
kaldırıldı. Görsel fark 6 px'lik yükselme kaybıyla sınırlı, buna karşılık fixed katmanlar
(eylem çubuğu, oynatıcı katmanları, sheet'ler) doğru referansı kullanıyor.

**Çubuk ne zaman görünür:** Sayfa başında künyedeki "N. bölümü izle" düğmesi zaten ekranda;
ikinci bir birincil eylem gürültü olur. Çubuk, JS gerektirmeyen kaydırma zaman çizelgesiyle
(`animation-timeline: scroll()`, `animation-range: 320px 420px`) bu noktadan sonra belirir.
Kaydırma zaman çizelgesini desteklemeyen tarayıcıda çubuk her zaman görünür kalır (güvenli
varsayılan). `prefers-reduced-motion`/sakin hareket animasyonu fiilen bitirir → yine görünür.

## Sorun 2 — AMOLED temasında metin siyah üstüne siyahtı

`[data-theme="amoled"]` bloğu yalnızca yüzeyleri (zemin, kart, çizgi) tanımlıyordu; `--foreground`,
`--primary`, `--muted-foreground` gibi metin tokenları `:root`'un **açık** tema değerlerinde
kalıyordu. Sonuç: siyah zeminde koyu gri başlıklar, neredeyse görünmez gezinme.

**Karar:** Koyu tema bloğu `[data-theme="dark"], [data-theme="amoled"]` olarak genişletildi;
AMOLED bloğu sonradan geldiği için yalnızca yüzeyleri ezer. Böylece AMOLED, koyu temanın tüm
okunabilirlik değerlerini devralır.

## Sorun 3 — Masaüstü yan menüde uzun ekranda boş orta bölüm

9 bağlantılık menü 1000 px yüksekliğinde ortada ~300 px boşluk bırakıyordu. Boşluğa süs
konmadı; gerçek bir hedef eklendi: nav'ın altına `mt-auto` ile "Bu sezon · <mevsim yıl> ·
Sezonun animelerine git" kısayolu (`currentSeason`), ince çerçeveli tek satır. Gruplar
`justify-between` ile dağıtılmadı: başlıklar arasında boşluk tarama sırasını bozuyordu.

## Doğrulama

- Ölçüm: çubuk kaydırmadan `visibility: hidden` + 121 px aşağıda; 500 px kaydırmada ve sayfa
  sonunda üst kenar **723 px** (viewport 844, alt çubuk 60) — sabit ve doğru.
- `e2e/detay.spec.ts` gerileme testi: mobilde çubuk başta gizli, kaydırınca görünür ve viewport
  tabanından en az 40 px yukarıda biter.
- `tsc`, ESLint, `next build`, tam Playwright paketi: **44 geçti, 1 atlandı** (test masaüstünde
  bilinçli atlanır).
- 390 px ve 1440 px ekran görüntüleri; AMOLED temada ana sayfa ve detay görsel olarak kontrol
  edildi.
