# Oynatıcı ve video kaynağı

Site gömülü (iframe) oynatıcı kullanmaz. Bölüm akışı **Migurdex** ile çözülür
([roxyrekt/Migurdex](https://github.com/roxyrekt/Migurdex)) ama sürekli çalışan bir sunucu yerine
**GitHub Actions** kullanılır: sağlayıcı adresleri imzalı ve saatler içinde öldüğü için önbellekle
birlikte istek üzerine çözümleme yapılır. Sadece **Türkçe** kaynaklar servis edilir; yabancı dilli
sonuçlar (`[GerDub]`, `[EngSub]` gibi) elenir.

## Akış

1. Oynatıcı `GET /api/player/stream?animeId=&episode=` çağırır.
2. Önbellekte (`player_stream_cache`) taze kaynak varsa doğrudan döner — oynatma anında başlar.
3. Yoksa sunucu `.github/workflows/player-resolve.yml` workflow'unu tetikler ve `202 { status:
   "pending" }` döner. Oynatıcı 3 saniyede bir tekrar sorar (≈75 saniye sınırı). Aynı bölüm için
   eş zamanlı onlarca çalışma başlamasın diye tetikleme hakkı veritabanında 120 saniyelik bir
   kilit satırıyla tutulur.
4. Workflow `scripts/player/resolve.py` ile Migurdex'in hazır Linux paketini indirir, yerel HTTP
   API'sini başlatır ve 14 Türk sağlayıcıda arar (TurkAnime, AniHub, Animexe, AnimPow, TRAnimeci…).
   Anizium listede yok: ücretli kaynak olduğu için çekilmiyor.
   bölümü bulup doğrudan m3u8/mp4 adreslerini çözer; ayakta olanları HMAC imzalı olarak
   `/api/player/bridge-callback`'e gönderir.
5. Geri çağrı adresleri tek tek yoklar (medya proxy'siyle aynı çıkış IP'si): yanıt vermeyen kaynak
   hiç önbelleğe yazılmaz. Kalanlar `expiresAt` imzadan hesaplanarak satıra yazılır.
6. Adresler tarayıcıya ham verilmez: `PLAYER_SECRET` ile imzalanmış `/api/player/media?t=...`
   proxy'sinden akar (m3u8 içindeki parça/anahtar adresleri yeniden yazılır, hoster'ın beklediği
   `Referer` imzaya gömülüp upstream'e taşınır).

İlk açılış ~40–70 saniye sürebilir (runner başlangıcı + sağlayıcı aramaları + extractor'lar). Aynı
bölüm ikinci kez açıldığında kaynak önbellekten gelir ve anında oynar.

## Kod düzeni

- `components/player/AnimePlayer.tsx` — oynatıcı bileşeni (kontrol çubuğu, menüler, yükleme akışı).
- `lib/player/prefs.ts` — cihazda saklanan tercihler (sarma adımı, hız, intro, SerialUpscale profili)
  ve `useSyncExternalStore` deposu.
- `lib/player/sources.ts` — akış yanıtı tipleri, kaynak sağlık yoklaması, süre biçimlendirme.
- `lib/player/enhancer.ts` — `SerialUpscale` (WebGL2 keskinleştirme + kare harmanlama).

## Oynatıcı özellikleri

- **Kaynak seçici:** oynatıcının altında ayrı bir bölümde, hangi site/kalite olduğu yazılı
  düğmelerle elle kaynak değiştirilir. Oynatılamayan (ağ hatası,
  "video silindi") ve 6 saniyeden kısa yer tutucu kaynaklar işaretlenir: seçicide görünmez, oynatıcı
  otomatik olarak sıradakine geçer ve kaynak `POST /api/player/report` ile sunucudaki önbellekten de
  düşürülür (başka kullanıcılar da görmesin).
- **İntro atlama:** `GET /api/player/intro` AniSkip'ten intro aralığını, Jikan/AnimeThemes'ten intro
  şarkısını getirir. Aralıkta "İntroyu atla" düğmesi çıkar; şarkı varsa Spotify'da açılır. Oynatıcı
  ayarlarından otomatik atlama açılabilir.
- **Dokunma:** oynatıcıya bir kez dokunmak videoyu durdurmaz, yalnızca kontrolleri açar/kapatır;
  sağ yarıya çift dokunma ileri, sol yarıya çift dokunma geri sarar.
- **Sarma ve hız:** ileri/geri adımı varsayılan 5 sn (3–30 sn arası seçilir), oynatma hızı
  0.75x–2x arası; ikisi de tarayıcıda hatırlanır.
- **Akıcı oynatma:** kaynaklar sırayla değil aynı anda yoklanır (en hızlısı başa alınır), hls.js
  tamponu mobil için kısalır, kalite oynatıcı boyutuna göre sınırlanır; medya parçaları tarayıcı ve
  CDN tarafında önbelleklenir, küçük segmentler fonksiyon belleğinde tutulur.
- **Altyazı:** akışa gömülü HLS altyazı izleri menüde listelenir. Animeye özel harici altyazı
  servisi (ör. OpenSubtitles) API anahtarı gerektirdiği için bağlı değil.

## Kurulum (tek seferlik)

1. **Vercel → Settings → Environment Variables**
   - `PLAYER_SECRET` = `openssl rand -hex 32`
   - `PLAYER_GITHUB_TOKEN` = ince taneli (fine-grained) kişisel anahtar; **yalnızca bu depo** için
     `Actions: Read and write` izni. (Push/commit yetkisi gerekmez.)
2. **GitHub → Settings → Secrets and variables → Actions**
   - Yeni gizli anahtar `PLAYER_SECRET` → Vercel'dekiyle **aynı** değer.
   - İsteğe bağlı değişken `APP_URL` → sitenin adresi (boşsa `https://serialanime.us.ci`).
3. Yeniden dağıt (yeni ortam değişkenleri için) — migration'lar dağıtım sırasında otomatik uygulanır
   (`player_stream_cache` tablosu).

## Neden cron ile "tüm linkler" çekilmiyor

İmzalı adresler saatler içinde ölüyor (`e=` parametresi genelde 4–12 saat). 6000+ anime × bölümleri
her turda çözmek hem saatlik kota hem de imza ömrü nedeniyle mümkün değil; çözülen link tur bitmeden
ölürdü. Bu yüzden önbellek gerçek kullanıma göre dolar: izlenen bölüm çözülür, imzası bitene kadar
önbellekte kalır, süresi dolunca bir sonraki istekte yenilenir.

## Sınırlar

- Workflow tetiklenemezse uç nokta `502 bridge_unavailable`, anahtar yoksa `503
  player_unconfigured` döner.
- GitHub Actions dakika kotası (özel depolarda aylık 2000 dk) tükenirse yeni çözümleme yapılamaz;
  önbellekteki bölümler çalışmaya devam eder.
- Hiçbir sağlayıcı o bölümü vermiyorsa kısa ömürlü (10 dk) "kaynak yok" işareti yazılır ve oynatıcı
  hemen "Türkçe altyazılı kaynak bulunamadı" gösterir.
- Workflow herhangi bir adımda düşerse `--notify-failure` adımı aynı işareti bırakır; oynatıcı
  dakikalarca beklemez.

## Otomatik test

`apps/web/e2e/oynatici.spec.ts`, gerçek sağlayıcı kaynağı olmadan (köprü anahtarı gerekmeden) oynatıcıyı
uçtan uca sınar: `apps/web/scripts/e2e-player-source.mts` geçici bir `player_stream_cache` satırına
herkese açık bir MP4 yazar, test oynatma/ilerleme/devam akışını doğrular ve satırı siler. Bu, köprü
akışının (workflow + Migurdex) yerine geçmez; onu yalnızca `PLAYER_GITHUB_TOKEN` ve GitHub Actions
sırrı tanımlıyken gerçek bir bölümle elle doğrulamak gerekir.
