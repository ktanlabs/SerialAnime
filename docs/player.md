# Oynatıcı ve video kaynağı

Site gömülü (iframe) oynatıcı kullanmaz. Bölüm akışı sunucu tarafında
[weeb-cli](https://github.com/ewgsta/weeb-cli) ile çözülür, video kendi oynatıcımızda oynar.

## Akış

1. `GET /api/player/stream?animeId=&episode=`
   - Animeden başlıkları alır, weeb-cli REST sunucusunda arar, bölümü ve akışları çözer.
   - Kaynak sunucunun adresi tarayıcıya verilmez; `PLAYER_SECRET` ile HMAC imzalanmış
     `/api/player/media?t=...` yolu döner.
2. `GET /api/player/media?t=...`
   - m3u8 listelerini indirir, içindeki parça/alt liste/anahtar adreslerini yeniden imzalar.
   - Parçaları kaynak sunucunun beklediği `Referer` başlığıyla çeker, `Range` isteklerini aktarır.
   - Bu yüzden kaynak sunucuların CORS ve Referer kısıtları tarayıcıyı bağlamaz.
3. Oynatıcı (`components/player/AnimePlayer.tsx`) HLS'i `hls.js` ile çözer; kalite, altyazı,
   tam ekran, küçük pencere, klavye kısayolları ve ilerleme kaydı kendi içindedir.

## weeb-cli sunucusu

weeb-cli bir Python aracıdır; Next süreci içinde çalıştırılmaz. Ayrı bir süreçte çalıştırılır:

```shell
pip install "weeb-cli[serve-restful]"
weeb-cli serve restful --host 0.0.0.0 --port 8080
```

Docker:

```shell
docker run -d --name weeb-restful -p 8080:8080 -e RESTFUL_PORT=8080 weeb-cli-restful
```

## Ortam değişkenleri

| Değişken | Açıklama |
| --- | --- |
| `WEEB_API_URL` | weeb-cli REST sunucusunun adresi, ör. `http://127.0.0.1:8080`. Tanımlı değilse oynatıcı "kaynak bağlanmamış" durumunu gösterir. |
| `WEEB_PROVIDERS` | Denenecek sağlayıcılar, virgülle. Varsayılan: `animecix,weeb,turkanime,allanime`. |
| `PLAYER_SECRET` | Medya proxy imzalarının anahtarı. Üretimde mutlaka verin (çok örnekli dağıtımda imzalar örnekler arasında doğrulanmalı). |
| `WEEB_API_TOKEN` | Köprü public adreste duruyorsa her istekte `x-player-token` başlığıyla gönderilir; ters vekil doğrular. |

## Public adreste barındırma (Vercel gibi)

Uygulama Vercel'de çalışıyorsa `WEEB_API_URL` olarak `127.0.0.1` işe yaramaz: köprünün internetten
erişilebilir bir HTTPS adresinde durması gerekir. weeb-cli sunucusunda kimlik doğrulama olmadığı için
önüne sırrı doğrulayan bir ters vekil koyun:

```nginx
server {
  listen 443 ssl;
  server_name weeb.ornek.com;

  location / {
    if ($http_x_player_token != "DEGISTIRILE_CANAK") { return 403; }
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_read_timeout 30s;
  }
}
```

Sonra uygulamada `WEEB_API_URL=https://weeb.ornek.com` ve `WEEB_API_TOKEN=DEGISTIRILE_CANAK` verin.

## Sınırlar

- Kaynak sağlayıcılar coğrafi kısıtlama uygulayabilir; sunucunun bulunduğu bölge kaynağı açamazsa
  oynatıcı "kaynak bulunamadı" gösterir. Bu durumda `WEEB_PROVIDERS` sırasını değiştirin.
- Arama sonuçları başlık eşleşmesiyle bulunur; Türkçe ve İngilizce başlıklar birlikte denenir.
- Çözülen akış adresleri 3 dakika, arama/bölüm listeleri 10 dakika süreç içi önbellekte tutulur.
