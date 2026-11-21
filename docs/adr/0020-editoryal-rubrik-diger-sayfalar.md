# ADR 0020 — Editoryal rubriğin detay, katalog, topluluk ve giriş sayfalarına yayılması

- Durum: kabul edildi
- Tarih: 2026-11-21
- Faz: 5 (ana sayfa) / görsel kimlik — devam
- İlgili: ADR 0019

## Sorun

ADR 0019 ana sayfayı "gece gösterimi programı" gibi kurdu: tek başlık, ince kural, renk yalnızca
bölüm kimliği ve seçim işareti. Diğer sayfalar bu rubriğin dışında kaldığı için aynı üründe iki
dil konuşuluyordu:

- **Anime detay:** künyedeki biçim/durum/yaş etiketleri üç ayrı dolgulu çip; bölüm bağlantıları
  `--primary` dolgulu kapsül; her blok (bölümler, özet, fragman, yorumlar) kendi kart kutusunda ve
  kendi başlığını çiziyordu. Künyedeki özet satırı `sm:block` yüzünden `line-clamp`'i kaybediyor,
  masaüstünde tam İngilizce özetle 300 px'ten fazla yer kaplıyordu.
- **Katalog:** tür çipleri seçiliyken `--primary` dolgu + beyaz metin; süzgeç çubuğu cam kart.
  Ayrıca kabuk `/anime` yolunu dar tuvalde (3xl) tuttuğu için `Page width="wide"` fiilen
  çalışmıyor, ızgara ve künye masaüstünde sıkışıyordu.
- **Topluluk:** sayfa başlığı "Akış" ile akışın kendi `<h2>`'si "Gönderiler" üst üste biniyordu;
  misafir çağrısı tam `--primary` dolgulu bloktu ve içindeki `muted` metin dolgu üstünde
  okunmuyordu (kontrast ihlali); yan panel iki ayrı kart + renkli ikon kutularıydı.
- **Giriş:** marka paneli ızgara deseni, iki blur lekesi, kapsül rozet ve eğimli poster yığınıyla
  süslenmişti; form tarafı sakin, marka tarafı gürültülüydü.

## Karar

Rubrik dört sayfaya da aynı kuralla uygulanır: **tek başlık, ince kural, renk yalnızca kimlik ve
seçim için.**

- **Tek uygulama.** `components/ui/kit.tsx` → `SectionBlock`: renkli tabular sıra numarası, tek
  `h2`, ince renkli üst kural, sağda ipucu ve bağlantı. Ana sayfanın yerel `SectionBlock`'u
  kaldırıldı ve aynı bileşen dört sayfada kullanılıyor.
- **Başlığı tek sahip çizer.** `EpisodeGrid` ve `Timeline` `header={false}` alır; bölüm başlığı,
  sayı ve "devam et" bağlantısı sayfanın `SectionBlock`'unda durur. Topluluk sayfasında `h1`
  "Akış" kalır, akışın iç başlığı çizilmez; yenile düğmesi sekme satırına taşınır.
- **Seçim zemin değil işaret.** Süzgeç/çip seçimleri `--accent` zemini + `--primary` metin + 1 px
  iç çerçeve; gezinme sekmeleri (topluluk sıralaması) alt çizgi. Dolu `--primary` yalnızca gerçek
  eylem düğmelerinde (izle, giriş yap) kalır. Detaydaki bölüm bağlantıları statik "seçili" kapsülü
  bırakır: seçim durumu yoksa işaret de yoktur.
- **Misafir çağrıları tek şerit.** Topluluktaki dolu mavi blok, ince üst/alt kurallı ve metni kendi
  zemininde kalan bir şeride dönüşür: kontrast düzelir, sayfa ilk ekranında tek bir eylem kalır.
- **Numara gerçek sıradır.** Detayda `01 Bölümler → 02 Özet → (varsa) 03 Fragman → 04 Yorumlar →
  Benzer animeler`; olmayan blok numara tüketmez, böylece numarada boşluk görünmez.
- **Geniş tuval.** `/anime` kabukta geniş sayfa listesine eklendi: katalog ızgarası ve künyenin
  bölüm + yan sütun düzeni lg'de 5xl tuvalde kurulur.
- **Giriş marka paneli editoryal künye.** Izgara, blur lekeleri ve kapsül rozet kaldırıldı; ince
  `--primary` çizgi + küçük harf aralıklı "SERIALANİME" etiketi, alta yaslanmış başlık ve tek sıra
  hizada poster şeridi. Kapak yoksa poster yerine üç satırlık numaralı künye. Poster eğimi ve
  dağınık yükseklikler kaldırıldı: gerçek kapak süs değil, program şeridi gibi okunur.

## Sonuç

- Ortak bileşen sayesinde bölüm başlığı tek yerde tanımlı; sayfalar arası ritim (boşluk, numara,
  kural) aynı.
- Kontrast: topluluk misafir şeridinde dolgu üstü `muted` metin kalmadı; künyedeki çipler yerine
  normal zeminde `muted-foreground` metin var (AA üstü).
- Detay künyesi kısaldı (özet 2 satırda kırpılıyor) ve bölüm listesi masaüstünde genişledi.
- Doğrulama: `tsc`, ESLint, `next build`, tam Playwright paketi **43/43**; 1440 px ve 390 px
  ekran görüntüleriyle dört sayfa, ayrıca koyu temada dört sayfa görsel olarak kontrol edildi.
- Bilinçli olarak yapılmayan: AMOLED temasının ayrı geçişi, masaüstü sol gezinme sütununun uzun
  ekrandaki boş orta bölümü, vitrin görsellerinin marka kimliği — sonraki tasarım turunda.
