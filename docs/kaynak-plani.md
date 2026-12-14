# Kaynak Planı — hızlı, sürekli ve tamamen ücretsiz kaynak çözümü

> Durum: araştırma + plan. 14 Aralık 2026'da canlı ölçümlerle hazırlandı.
> Hiçbir kod değiştirilmedi; bu belge uygulama sırasını ve gerekçeleri tutar.

## 1. Sorun

İki ayrı sorun var ve karışıyor:

1. **Kullanıcı bekliyor.** Site önbellekte kaynak bulamayınca GitHub Actions workflow'u tetikleniyor.
   Ölçülen soğuk yol: checkout → `pip install weeb-cli` → RESTful API açılışı → arama → kaynak → geri
   yazma. Toplam 60–120 saniye. Oynatıcı bu süre boyunca "Kaynak bulunuyor" gösteriyor.
2. **Linkler kırılıyor.** Sağlayıcılar imzalı `.m3u8` veriyor; ömür saatler. Üstüne sağlayıcı siteleri
   kapanıyor ve domain değiştiriyor.

## 2. Bugünkü durum (ölçüldü)

`weeb-cli` (güncel sürüm, 14 Aralık 2026) ile yapılan aramalar:

| Sağlayıcı | Durum | Süre | Sonuç |
|---|---|---|---|
| `animecix` | açık | 4,9 s | `[]` — sonuç yok (API başlığı/anahtarı değişmiş) |
| `turkanime` | açık | 2,0 s | `[]` — `turkanime.tv` kapandı |
| `anizle` | **kapalı** | — | `disabled` |
| `weeb` | açık | 0,3 s | çalışıyor (aşağıya bak) |

Yani `DEFAULT_PROVIDER_ORDER` içindeki üç sağlayıcıdan **ikisi ölü**. Kırılmaların büyük kısmı
gecikme değil, bu sağlayıcı çürümesi.

## 3. Ağ üzerinde yapılan ölçümler

### 3.1 Google Drive (kullanıcının önerisi) — eleniyor

- Drive linki `<video src>` olarak **çalışmaz**. Tarayıcı video verisi değil HTML önizleme sayfası alır.
- Tek çalışan yol `/file/d/<ID>/preview` iframe'i: kendi oynatıcımız, altyazı, kalite, ilerleme,
  intro atlama ve telemetri devre dışı kalır. Drive oynatıcısı **1080p'de durur**.
- Google, dosya başına eşzamanlı izlenme/indirme sınırı koyuyor ve aşılınca dosyayı **geçici olarak
  bloke ediyor** (sayı yayınlamıyor, genelde 24 saatte açılıyor).
- Drive API ile `alt=media` indirme OAuth ister; tarayıcıya token koymak güvenlik hatası.
- Sonuç: Drive **oynatma kaynağı olarak** uygun değil. En fazla "iframe yedek sunucu" olur; asıl yol olamaz.

### 3.2 Türkanime (yeni domain `turkanime.to`) — sadece yedek

- Bölüm sayfası kendi imzalı embed'ini veriyor: `/embed/<id>?expires=…&signature=…`.
- Ölçüm: `expires` **365 gün** sonrası. Yani embed katmanı neredeyse kalıcı.
- Ama embed içinde üçüncü taraf oynatıcı var (`filemoon.sx` gibi) ve içinden m3u8 çıkarmak JS
  çalıştırmayı gerektiriyor; tokenlar kısa ömürlü. Zincirin en kırılgan halkası bu.
- Sonuç: "sayfa adresini sakla, medyayı her açılışta çöz" modeli burada zorunlu → yavaş kalır.

### 3.3 weeb-cli `weeb` sağlayıcısı — **kazanan**

Sağlayıcı, halka açık bir JSON API kullanıyor (`anime-api.ewgsta.workers.dev`):

| Çağrı | İçerik | Ölçülen süre |
|---|---|---|
| `GET /search?q=` | anime listesi (id, ad, slug, kapak) | **0,29 s** |
| `GET /animes/<slug>` | künye + **tüm bölümler** + her bölümün oynatma adresleri | **0,22 s** |
| `GET /animes?page=1&limit=500` | katalog (sayfalı) | 0,2 s |
| `GET /watch/<token>` | doğrudan MP4 | Range destekli |

Oynatma adresi `https://anime-api.ewgsta.workers.dev/watch/<base64>` biçiminde ve base64'ün içi şu:

```json
{"id":"66b407d408a7b13eac9e7f82","src":"backblaze","ts":1797254714544,"salt":"5296at"}
```

Canlı testler:

- **İmza yok.** `ts` 2020'ye, `salt` rastgele değere çekildi → yine **HTTP 200, video/mp4**.
  Yani link bittiği için kırılmıyor; sadece `id` geçerli oldukça çalışıyor. Bu, "linkler kırılıyor"
  sorununu doğrudan çözer: linki bir kez alıp veritabanına yazmak yeterli.
- **Range var:** `Range: bytes=1000-2000` → `206`, `content-range: …/372373767`. İleri/geri sarma çalışır.
- `access-control-allow-origin: *`, `cache-control: max-age=86400`, `content-type: video/mp4`.
- Örnek dosya 372 MB (1080p), ilk 40 saniyede tamamı indirildi (~43 MB/s), `cf-cache-status: HIT`.
- Geçersiz `id` → `404` (sağlık kontrolü için kullanılabilir).
- **Yalnızca `src: "backblaze"` (Primary CDN) çalışıyor.** `w1` / `w2` yansımaları `403` dönüyor.
- Dosyada **soft altyazı yok** (moov içinde `tx3g`/`wvtt` izi yok): Türkçe altyazı görüntüye gömülü
  ya da dublaj. Bu doğrulanmalı.
- Cloudflare bot kontrolü var: tarayıcı olmayan User-Agent `403` alıyor. Sunucu isteği normal tarayıcı
  User-Agent'ı göndermeli.

**Sınır:** katalog 530 başlık (500 + 30). "naruto", "attack on titan" gibi bazı popüler adlar yok.
Bu yüzden tek başına yeterli değil; **hızlı birincil katman**, tam kapsam için yedek şart.

### 3.4 Diğer seçenekler

| Seçenek | Durum | Neden seçilmedi |
|---|---|---|
| AnimeDepo statik arşivi | 6.098 anime, 83.492 JSON, `last_update` **14 Eyl 2026** (donmuş) | Yeni bölüm yok; kayıtların çoğu `mask`/`path` (ölü turkanime oynatıcısı). Sadece eski seriler için yedek |
| OpenAnime (`openani.me`) | JSON ama jetonlu, Cloudflare arkasında | Jeton olmadan akış 404; oturum/çerez bakımı gerekir |
| Genel açık API'ler (Consumet/Anify/HiAnime klonları) | değişken | İngilizce odaklı, sahipli değil, sertifika/limit belirsiz |
| Cloudflare Workers'ta kazıma | ücretsiz | **10 ms CPU/istek** sınırı; HTML/JS çözümleme sığmaz |
| Render / Koyeb free | ücretsiz | 15 dk / 1 saat boşta uyku → "sürekli" değil |
| **Oracle Cloud Always Free** | 2 OCPU + 12 GB ARM, uyku yok | Kart istiyor, boş VM geri alınabiliyor (7 gün <%20 kullanım). İkinci aşama için en iyi aday |

## 4. Önerilen mimari

Sıra: **kalıcı link → hızlı API → mevcut sağlayıcı çözücü → arşiv.**

| Katman | Kaynak | Tipik süre | Ömür |
|---|---|---|---|
| **L0** | `player_direct_links` (yeni tablo): kalıcı MP4 adresi | **0 ms** (DB) | aylar; bozulunca düşer |
| **L1** | ewgsta API: `/search` + `/animes/<slug>` | **0,5 s** | - |
| **L2** | `provider_episodes` / `provider_matches` + weeb-cli | 5–20 s | 30 gün (mevcut) |
| **L3** | Internet Archive | 3–10 s | mevcut |
| **L4** | GitHub Actions soğuk yol | 60–120 s | mevcut (yalnızca son çare) |

### Akış (`/api/player/stream`)

1. `isStreamBlocked` → DMCA kontrolü (değişmiyor).
2. **L0** oku. Varsa imzala ve hemen dön. Kullanıcı beklemez, Actions çalışmaz.
3. Yoksa **L1**: başlıkları sırayla `search` et, en iyi eşleşmeyi seç, `animes/<slug>` çek,
   bölüm numarasından `sources` al, yalnızca `src: backblaze` olanı al, L0'a yaz (ömür 90 gün).
4. L1 başarısızsa **L2 → L3 → L4** (mevcut kod aynen kalır).
5. Yanıtta kaynak `server` alanı `"weeb"` olur; L0 kayıtları `report` ile düşürülebilir.

### Neden bu, "sürekli" sayılır

- L0 dolduktan sonra oynatma için **hiçbir dış istek** gerekmez; ne Actions, ne zamanlayıcı.
- Katalog doldurma işi (530 anime × 1 istek) tek seferde ~5 dakika. Sonra sadece yeni bölümler:
  günde bir kez `page=1` taraması yeter.
- Ücretsiz: API istekleri ve video trafiği bizim sunucumuzdan geçmiyor (tarayıcı doğrudan izliyor).

## 5. Uygulama adımları

1. **Şema:** `packages/db/src/schema/player.ts` içine `playerDirectLink`
   (`animeId`, `episodeNumber`, `url`, `provider`, `quality`, `checkedAt`, `fails`, `enabled`) +
   migration. (`player_stream_cache`'e 90 günlük `expiresAt` yazmak da olur; ayrı tablo sağlık
   sayacı ve `fails` için daha temiz.)
2. **`apps/web/lib/player/ewgsta.ts`:** `search`, `detail`, `pickBest(title[])`, `toSources()`.
   Tarayıcı User-Agent, 8 s zaman aşımı, iki deneme. Saf fonksiyonlar testli (başlık puanı mevcut
   `resolve.py` mantığıyla aynı).
3. **`stream/route.ts`:** L0 okuma + L1 yazma; L2–L4 aynen kalır. Metrik: `cacheLayer: "l0" | "l1"`.
4. **`app/api/player/report/route.ts`:** L0 kaydı bozuk bildirilirse `fails++`, 2'de `enabled=false`.
5. **Doldurma:** mevcut `player-prewarm.yml` yerine tek seferlik betik (`scripts/player/fill-links.py`)
   + günlük cron. Actions dakikası harcamaz (isteğe bağlı: Vercel cron).
6. **`providers.ts`:** `DEFAULT_PROVIDER_ORDER`'dan `animecix`/`turkanime` çıkarılır ya da
   `priority` 50'ye düşürülür; `weeb` başa alınır. Ölü sağlayıcı devre kesiciyi meşgul etmesin.
7. **Doğrulama:** tek gerçek test: 10 popüler + 10 eski bölüm aç, ilk kare süresini ölç.

Tahmini iş: 1 gün. Risk düşük; her adım tek başına geri alınabilir.

## 6. Risklere karşı önlemler

| Risk | Önlem |
|---|---|
| API sahibi kapanır / politika değişir | L0 linkleri kalır (video ayrı sunucuda). API yoksa L2–L4 devrede. Kod tek dosyada, silmesi kolay |
| Worker günlük 100 bin istek sınırı | Normal oynatmada API'ye hiç gidilmiyor; sadece yeni bölüm çözümü |
| Video trafiği başkasının Worker'ından geçiyor | Ölçek büyürse Oracle Always Free VM'de kendi çözücü + proxy (10 TB/ay ücretsiz çıkış) |
| `backblaze` dosyası silinir | Oynatıcı zaten `report` ile düşürür, sonraki açılış L1 → L2'ye iner |
| Türkçe altyazı doğrulanmadı | İlk 5 bölümde elle kontrol; gerekirse yalnızca altyazılı başlıklarda L1 kullan |
| Hukuki | Mevcut `stream_blocks` ve DMCA akışı değişmiyor; L0 kayıtları da engelden geçiyor |

## 7. Karar

1. **Şimdi:** L0 + L1 (ewgsta API) katmanını ekle. Kullanıcı beklemesi ~0'a iner, kırık link sorunu
   büyük ölçüde biter, maliyet 0.
2. **Sonra (ölçek gerekirse):** Oracle Cloud Always Free ARM VM'de kendi çözücü + önbellek; GitHub
   Actions yalnızca son çare olarak kalır.
3. **Yapılmayacak:** Google Drive'ı ana kaynak yapmak; Cloudflare Workers'ta kazıma; ücretli host.

## 8. Uygulama (14 Aralık 2026)

L0 + L1 katmanları eklendi. GitHub Actions yolu değişmeden duruyor, artık yalnızca son çare.

| Dosya | Değişiklik |
|---|---|
| `apps/web/lib/player/fast-source.ts` | Yeni. L1: arama, detay, adres çözme, oynatılabilirlik yoklaması |
| `apps/web/lib/player/fast-source.test.ts` | Yeni. 14 test (başlık puanı, aday seçimi, adres çözme) |
| `apps/web/lib/player/bridge.ts` | `writeResolvedStream`: uzun ömürlü kaynak kaydı |
| `apps/web/app/api/player/stream/route.ts` | L1 denemesi; L1 kaydı okununca metrik `l0` yazılır |
| `apps/web/lib/player/prefetch.ts` | Sonraki bölüm önce L1 ile ısıtılır |
| `apps/web/lib/player/providers.ts`, `scripts/player/resolve.py` | Sağlayıcı sırası: `weeb` başta |
| `scripts/player/measure-fast.mts` | Ölçüm betiği |

Ayarlar: `PLAYER_FAST_API=0` katmanı kapatır, `PLAYER_FAST_API_URL` taban adresi değiştirir.
Varsayılan olarak açık.

### Ölçüm (14 Aralık 2026, bu sunucudan)

`node --conditions=react-server --import tsx scripts/player/measure-fast.mts`

| Bölüm | Arama + detay | İlk bayt | Sonuç |
|---|---|---|---|
| Frieren 1 | 746 ms | 1313 ms | 206, 128 KB |
| Jujutsu Kaisen 3 | 1215 ms | 407 ms | 206, 128 KB |
| Solo Leveling 5 | 1015 ms | 697 ms | 206, 128 KB |
| Dandadan 2 | 1079 ms | 237 ms | 206, 128 KB |
| One Piece 1100 | — | — | kaynak yok (HLS) |

İlk kare süresi ≈ arama+detay + ilk bayt. Link önbelleğe yazıldıktan sonra (L0) bu süre sıfıra
iner; ölçüm yalnızca ilk çözümlemeyi gösterir.

### L0 yazımı doğrulandı (14 Aralık 2026)

Geçici bir Postgres başlatılıp 26 migration uygulandı, sonra uygulamanın kendi fonksiyonları
çağrıldı:

- `writeResolvedStream` satırı yazdı: `provider=ewgsta`, 1 kaynak, ömür 90 gün.
- `readCachedStream` aynı satırı gördü (`expiresAt` 2027-03-14).
- İkinci yazma satır çoğaltmadı: satır sayısı 1 kaldı (upsert).
- Tablo yokken yazma hata fırlattı; rota bu hatayı artık günlüğe yazıyor (`[player] L1 kaydı yazılamadı`).

### Arama birebir metin (arama düzeltmesi)

14 Aralık 2026'da üretimde "hiçbir animede kaynak bulunamadı" bildirildi. Sebep, API'nin
araması: `q` değeri birebir metin olarak aranıyor.

- Katalogda `Frieren: Beyond Journey’s End` var, ama veritabanındaki başlık **kıvrık kesme**
  (`’`) taşıdığı için arama boş liste dönüyordu. `Frieren` yazınca seri bulunuyor.
- Aynı başlık iki kez (görünen ad ve İngilizce ad) aranıyordu; romaji adı sıraya hiç gelmiyordu.

Düzeltme: her başlık için kısa biçimler de aranır (iki nokta öncesi, sezon işareti çıkarılmış
hâli) ve sorgular paralel çalışır. Sezon işaretli başlıkta (`Dandadan 3rd Season`) yalnızca aynı
sezon numarasını taşıyan aday kabul edilir; yanlış sezonun bölümü gösterilmez.

Üretim örneklemi (bölüm 1): Jujutsu Kaisen, Solo Leveling, Attack on Titan, BLUE LOCK ve
Frieren kaynak buldu. One Piece HLS listesi döndürüyor (parçalar 400), Naruto ve Chainsaw Man
API kataloğunda yok, Dandadan 3. sezonun kaydı katalogda yok — bunlar kaynaksız kalıyor.

### Oynatma engeli: CORP (14 Aralık 2026)

Kaynak bulunduğu hâlde tarayıcı "Bu bölümdeki kaynaklar oynatılamadı" diyordu. Sebep ölçüldü:
doğrudan CDN adresi yanıtında `cross-origin-resource-policy: same-origin` var; Chrome medya
isteğini `ERR_BLOCKED_BY_RESPONSE.NotSameOrigin` ile kesiyor. curl etkilenmediği için sorun
görünmüyordu.

Düzeltme: L1 kaynakları da imzalı `/api/player/media` proxy'sinden verilir. Ölçüm: taze bölüm
5 sn içinde oynadı (`readyState=4`, `paused=false`).

Ek olarak arama/eşleşme düzeltmeleri:

- Arama boş dönerse başlıklar API kataloğunun tamamıyla (530 ad) yerel olarak puanlanır.
- `3rd Season`, `Season 3` ve `3. Sezon` aynı sezon sayılır (`… s3`).
- Sezon işaretli başlıkta kısa sorgu da sezon numarasını taşır; önceden `Frieren … Season 2`
  yanlışlıkla 1. sezonu açıyordu.

Örneklem (12 başlık, bölüm 1): 5 kaynak buldu. Kalanlar kataloğun sınırı: Naruto, Howl's Moving
Castle, Spirited Away, Re:ZERO 4. sezon ve Dandadan 3. sezon katalogda yok; One Piece HLS.

### Ölçümde çıkan sınır

`watch` adresi her zaman dosya döndürmüyor: One Piece gibi serilerde **HLS listesi** dönüyor ve
listedeki parçalar (`segment0.ts`) bizim istemcimizden açılmıyor (400/404). Bu yüzden çözme
sırasında adres bir `Range: bytes=0-0` isteğiyle yoklanır; yalnızca `video/*` dönen adresler
kullanılır. HLS dönen bölümler L1'i atlar, alt katmanlara düşer.

## Turkanime katmanı (14 Aralık 2026)

Katalog dışı animeler için `turkanime.to` eklendi (`apps/web/lib/player/turkanime-source.ts`).
Site HTML sunucuda üretiliyor; tarayıcı çalıştırmak gerekmiyor. Zincir:

1. `GET /ara?q=<başlık>` → anime kartları (`kart-ust-ad` başlığı). Türkanime adları **Japonca
   romaji** (`Ore dake Level Up na Ken`, `Sen to Chihiro no Kamikakushi`). Veritabanındaki romaji
   adı da arandığı için eşleşme tutuyor.
2. `GET /anime/<slug>/` → sayısal kimlik (`animeId`).
3. `GET /ajax/bolumler?animeId=<id>` → **tam bölüm listesi**. Anime sayfasının kendisi yalnızca son
   bölümleri taşıyor; bu yüzden AJAX ucu okunuyor. Filmlerde tek bağlantı (`/video/<slug>/`) 1.
   bölüm sayılır.
4. `GET /video/<slug>-<N>-bolum/` → imzalı embed adresleri (`/embed/<id>?expires&signature`).
   Embed imzası ~1 gün yaşıyor; bu yüzden embed adresi saklanmaz, her çözümlemede yeniden alınır.
5. `GET /embed/<id>...` → hoster sayfası (`<iframe src>`).

Hoster eşlemesi (doğrudan oynatılabilir adres verenler):

| Hoster | Yöntem | Tür | Ömür |
|---|---|---|---|
| `my.mail.ru` | `/+/video/meta/<id>` JSON → `videos[]` (1080p, 360p) | MP4 | uzun |
| `sendvid.com` | sayfadaki `videos*.sendvid.com/....mp4` | MP4 | `validto` (~1 gün) |

Atlanan hoster'lar:

- `uqload.vc`, `abyssplayer.com` — HLS listesi **IP'ye bağlı** jetonla veriliyor. Liste başka
  sunucudan açılınca `403` dönüyor; ölçüldü (Vercel iad1 çıkışında da aynı). Paketlenmiş betik
  çözüldü ve `master.m3u8` → varyant → parça zinciri aynı IP'den çalıştı; proxy'den çalışmadı.
- `video.sibnet.ru` — sunucudan erişilemiyor (zaman aşımı); hem yerelde hem Vercel'de.
- `ok.ru`, `vk.com`, `voe.sx`, `yourupload.com`, Google Drive — tarayıcıda oturum/JS ya da
  iframe oynatıcı istiyor.

Ölçüm (yerel, bölüm 1):

| Başlık | Sonuç | Süre |
|---|---|---|
| Naruto | 3 kaynak (mail.ru 1080p/720p/360p) | 5,9 s |
| Dandadan | 2 kaynak (sendvid, mail.ru 1080p) | 8,4 s |
| Howl's Moving Castle | 4 kaynak (mail.ru 720p/360p ×2) | 7,0 s |
| Spirited Away | 2 kaynak (mail.ru 720p/360p) | 5,0 s |
| Solo Leveling | kaynak yok (yalnızca abyss/voe/uqload) | 5,0 s |
| Re:ZERO 4. sezon | kaynak yok (abyss/voe/sibnet/drive) | 10,8 s |

Üretimde (`serialanime.us.ci`) doğrulandı: Naruto, Howl's Moving Castle ve Spirited Away bölüm 1
`provider: "turkanime"` ile döndü; kaynaklar medya proxy'sinden `206 video/mp4` verdi. Solo Leveling
katalogdan (`ewgsta`) geldi.

### GitHub Actions yolu kapatıldı

Playback sırasında tetiklenen `player-resolve.yml` silindi; `requestResolve`, kilidi ve workflow
tetikleme kodu kaldırıldı. Sağlayıcıları (animecix, turkanime) boş liste dönüyordu, bu yüzden her
istek boşuna 1–2 dakika bekliyordu. Akış artık iki katmanlı: hızlı API → turkanime.to. Yönetici
toplu taraması da aynı iki katmanı çağırır; tarama sonucu `pending` yerine `ready`/`empty` döner.
