# Oynatıcı ve video kaynağı

Site gömülü (iframe) oynatıcı kullanmaz. Bölüm linkleri
[TürkAnime arşivinden](https://github.com/Berke-aras/turkanime-arsiv) okunur, kendi oynatıcımızda oynar.
Arşiv kapanan `turkanime.tv`'nin kataloğudur: 6100+ anime, bölüm listeleri ve üçüncü taraf izleme
linkleri (Sibnet, Uqload, GDrive, VK...). Depoda video dosyası yoktur.

## Akış

1. `GET /api/player/stream?animeId=&episode=`
   - Animeden başlıkları alır, arşivde animeyi bulur (`kaynak/data.js`), bölümü seçer
     (`kaynak/b/<slug>.js`).
   - Kendi oynatıcımızda açılabilen sağlayıcılar (Sibnet, Uqload) doğrudan video adresine çevrilir
     (`lib/player/extract.ts`).
   - Tarayıcıya kaynak sunucunun adresi verilmez: `PLAYER_SECRET` ile HMAC imzalanmış
     `/api/player/media?t=...` yolu döner.
   - Çevrilemeyen sağlayıcılar `embeds` listesinde döner; oynatıcı bunları "yeni sekmede aç" olarak
     gösterir.
2. `GET /api/player/media?t=...`
   - m3u8 listelerini indirir, içindeki parça/alt liste/anahtar adreslerini yeniden imzalar.
   - Parçaları kaynak sunucunun beklediği `Referer` başlığıyla çeker, `Range` isteklerini aktarır.
3. Oynatıcı (`components/player/AnimePlayer.tsx`) HLS'i `hls.js` ile çözer; kalite, altyazı,
   tam ekran, küçük pencere, klavye kısayolları ve ilerleme kaydı kendi içindedir.

## Ortam değişkenleri

| Değişken | Açıklama |
| --- | --- |
| `ARCHIVE_BASE_URL` | Arşiv verisinin ham adresi. Varsayılan: `https://raw.githubusercontent.com/Berke-aras/turkanime-arsiv/main`. Arşivin bir çatalını (fork) kullanmak istersen buraya yaz. |
| `PLAYER_SECRET` | Medya proxy imzalarının anahtarı. Üretimde mutlaka verin (çok örnekli dağıtımda imzalar örnekler arasında doğrulanmalı). |

Veritabanı, sunucu ya da ek servis gerekmez: arşiv statik dosyalardan okunur ve süreç içi
önbellekte tutulur (anime listesi 6 saat, bölüm dosyaları 6 saat).

## Sınırlar

- Arşivdeki linklerin çoğu (GDrive, VK, OK.ru, Mail.ru, Mp4upload...) doğrudan akıtılamıyor; bu
  bölümler için oynatıcı "yeni sekmede aç" listesini gösterir. Kendi oynatıcıda oynayanlar Sibnet ve
  Uqload linkleridir.
- Sibnet yoğunlukta geçici olarak 403 döndürüyor; çözümleme başarısız olursa oynatıcı "Tekrar dene"
  düğmesiyle kalır.
- Uqload, veri merkezi IP'lerine (Vercel dahil) Cloudflare koruması uygulayabiliyor; bu durumda o
  bölüm de "yeni sekmede aç" listesine düşer.
- Arşivde olmayan ya da başlığı eşleşmeyen animelerde oynatıcı "Bu bölüm arşivde bulunamadı" der.
