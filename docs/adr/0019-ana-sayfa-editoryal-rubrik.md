# ADR 0019 — Ana sayfada editoryal rubrik: tek başlık, sakin raf

- Durum: kabul edildi
- Tarih: 2026-11-21
- Faz: 5 (ana sayfa) / görsel kimlik

## Sorun

Ana sayfa \"her bölüm ayrı bir renkli kart\" yaklaşımıyla kurulmuştu: dokuz bölümün her biri
kendi renkli üst şeridi, dolgulu numara rozeti, degrade zemini ve ilk ikisinde neon ışık geçişi
taşıyordu. İçerik rafları da kendi başlığını çizdiği için aynı başlık iki kez üst üste
görünüyordu (\"Bu sezon\" → \"Bu sezon\").

Sonuç: hiyerarşi değil gürültü. Hangi bloğun daha önemli olduğu okunamıyor, renk kimlik değil
süs işlevi görüyordu. Ayrıca vitrindeki seçili satır düz `--primary` dolguydu ve üstüne gelen
koyu metin okunmuyordu (WCAG kontrast ihlali).

## Karar

**Ana sayfa bir \"gece gösterimi programı\" gibi okunur:** tek vitrin, ardından editoryal
ritimle dizilmiş sakin raflar.

- **Bölüm = ince bir kural + renkli sıra numarası + başlık.** Renkli kart dokusu, neon çerçeve,
  dolgulu numara rozeti ve renkli \"hint\" çipi kaldırıldı. Renk yalnızca bölüm kimliği için
  (numara + üst kural) kullanılır.
- **Tek başlık kuralı.** Bölüm başlığı ve \"tümünü gör\" bağlantısı bölüm başlığında durur;
  `AnimeRail`, `TrendingBoard` ve `CommunityHighlights` `header={false}` ile başlık çizmez.
  Aynı başlık iki kez yazılmaz.
- **Seçim zemin değil işaret.** Vitrindeki seçili satır/bölüm: yumuşak vurgu zemini, renkli
  çerçeve ve sol kenarda 2 px accent çizgisi (`--accent` + `--primary`). Metin `--foreground`
  kalır; dolgu üstüne koyu metin sorunu ortadan kalkar.
- **Hızlı erişim tek şerit.** Dört ayrı kart yerine bölünmüş tek şerit; 44 px dokunma hedefi
  korunur.
- **Misafir akışı tek panel.** \"Üç adımda başla\" üç ayrı kart + renkli ikon kutusu yerine tek
  panel, ince ayraçlar ve tabular sıra numarası kullanır. Sıra gerçek olduğu için numara kalır.

## Sonuç

- Ana sayfa 3 dosyada (`app/page.tsx`, `HomeHero`, `TrendingBoard`/`CommunityHighlights`
  başlık seçeneği) sadeleşti; diğer sayfaların raf başlıkları değişmedi (`header` varsayılan
  `true`).
- Kontrast: seçili satır artık `--accent` zemini + `--foreground` metin; dolgu üstü koyu metin
  yok.
- Doğrulama: `tsc`, ESLint, `next build`, tam Playwright paketi; ayrıca 1440 px ve 390 px
  ekran görüntüleriyle görsel kontrol (masaüstü + mobil, karanlık tema hariç).
- Bilinçli olarak yapılmayan: masaüstü sol gezinme sütununun uzun ekrandaki boş orta bölümü,
  vitrin görselinin marka kimliği (afiş görselleri AniList'ten gelir) ve karanlık/AMOLED
  temaların bu rubrikle ayrıca gözden geçirilmesi — sonraki tasarım turuna bırakıldı.
