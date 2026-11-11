# Oynatıcı ve video kaynağı

Site gömülü (iframe) oynatıcı kullanmaz. Bölüm akışı **weeb-cli** ile çözülür
([ewgsta/weeb-cli](https://github.com/ewgsta/weeb-cli)) ama sürekli çalışan bir sunucu yerine
**GitHub Actions** kullanılır: sağlayıcı adresleri imzalı ve saatler içinde öldüğü için önbellekle
birlikte istek üzerine çözümleme yapılır.

## Akış

1. Oynatıcı `GET /api/player/stream?animeId=&episode=` çağırır.
2. Önbellekte (`player_stream_cache`) taze kaynak varsa doğrudan döner — oynatma anında başlar.
3. Yoksa sunucu `.github/workflows/player-resolve.yml` workflow'unu tetikler ve `202 { status:
   "pending" }` döner. Oynatıcı 4 saniyede bir tekrar sorar (≈3 dakika sınırı).
4. Workflow `scripts/player/resolve.py` ile sağlayıcıları sırayla dener (animecix → weeb → aniworld →
   docchi → allanime → turkanime), imzalı m3u8/mp4 adreslerini toplar ve HMAC imzalı olarak
   `/api/player/bridge-callback`'e gönderir.
5. Geri çağrı satırı yazar (`expiresAt` imzadan hesaplanır). Oynatıcının bir sonraki sorusu kaynağı
   alır ve video başlar.
6. Adresler tarayıcıya ham verilmez: `PLAYER_SECRET` ile imzalanmış `/api/player/media?t=...`
   proxy'sinden akar (m3u8 içindeki parça/anahtar adresleri yeniden yazılır, gerekli `Referer`
   eklenir).

İlk açılış ~40–90 saniye sürebilir (runner başlangıcı + sağlayıcı aramaları). Aynı bölüm ikinci kez
açıldığında kaynak önbellekten gelir ve anında oynar.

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
- Hiçbir sağlayıcı o bölümü vermiyorsa önbellek yazılmaz ve oynatıcı "kaynak bulunamadı" gösterir.
