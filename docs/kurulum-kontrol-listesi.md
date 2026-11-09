# Kurulum kontrol listesi (Vercel + Neon)

Kod tamam; yayına almak için sırayla:

## 1. Hesaplar
- [ ] **Neon** (neon.tech): proje + veritabanı. "Connection string"i al. Vercel'in Neon entegrasyonunu kullanırsan `DATABASE_URL` ve `DATABASE_URL_UNPOOLED` kendiliğinden eklenir.
- [ ] **Resend** (resend.com): alan adını doğrula, API anahtarı al. (Doğrulama/şifre sıfırlama/e-posta değiştirme e-postaları buradan gider.)
- [ ] **Google ile giriş** (isteğe bağlı): Google Cloud Console → Credentials → OAuth 2.0 Client ID (Web). Yetkili yönlendirme URI'si: `https://<site>/api/auth/callback/google` (preview için ayrıca vercel.app adresi). `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` değişkenlerini Vercel'e ekle.
- [ ] **MyAnimeList API** (isteğe bağlı, MAL bağlama ve içe aktarma için): uygulama oluştur, yönlendirme adresi `https://<site>/api/integrations/mal/callback`.
- [ ] **Cloudflare** (isteğe bağlı, canlı varlık/presence için): `apps/realtime` Worker'ı.

## 2. Vercel projesi
- [ ] GitHub reposunu içe aktar. **Root Directory: `apps/web`**. Framework: Next.js.
- [ ] Ortam değişkenleri (Production; Preview için ayrı veritabanı kullanılması önerilir):

| Değişken | Zorunlu | Not |
|---|---|---|
| `DATABASE_URL` | evet | Neon bağlantı adresi |
| `BETTER_AUTH_SECRET` | evet | `openssl rand -hex 32` ile üret |
| `RESEND_API_KEY`, `EMAIL_FROM` | evet | Doğrulanmış gönderen adresi |
| `FOUNDER_EMAIL` | önerilir | İlk "Kurucu" hesabı bu e-postayla kayıt olup doğrulayınca atanır |
| `NEXT_PUBLIC_SITE_URL` | hayır | Boşsa Vercel'in alan adı otomatik bulunur |
| `CRON_SECRET` | önerilir | Katalog senkron cron'unu korur; boşsa yalnızca Vercel Cron çağrısı kabul edilir |
| `MAL_CLIENT_ID`, `MAL_CLIENT_SECRET` | hayır | MAL bağlama/içe aktarma |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | hayır | Google ile giriş; ikisi de doluysa düğme görünür |
| `REALTIME_TOKEN_SECRET`, `REALTIME_BASE_URL` | hayır | Presence (Worker dağıtımından sonra) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | hayır | Paylaşılan istek sınırı; yoksa bellek içi sayaç |
| `CATALOG_INCLUDE_ADULT` | hayır | `true` olursa 18+ kayıtlar kataloğa alınır (varsayılan `false`) |
| `CSP_ENFORCE` | hayır | `true` → CSP zorlayıcı (önce `[csp]` log'unu temizle) |

## 3. İlk dağıtım
- [ ] `main`'e push → Vercel derler. Production derlemesi migration'ları (`0000`…`0006`) kendiliğinden uygular; log'da `[migrate]` satırlarını gör.
- [ ] Codespaces'te `pnpm install` çalışınca güncellenen `pnpm-lock.yaml`'ı **commit et** (hls.js eklendi). Sonra `apps/web/vercel.json` ve `.github/workflows/ci.yml` içindeki `--no-frozen-lockfile`'ı `--frozen-lockfile`'a çevir.
- [ ] Siteyi aç; `FOUNDER_EMAIL` adresiyle kayıt ol, e-postayı doğrula → Moderasyon Paneli açılır.
- [ ] İlk katalog senkronu: Vercel → Settings → Cron Jobs → **Run** (ya da `/api/cron/sync-anilist`'i `Authorization: Bearer <CRON_SECRET>` ile çağır).

## 4. İsteğe bağlı
- [ ] GitHub → Settings → Secrets and variables → Actions: `SITE_URL` (variable) → Lighthouse; `CRON_SECRET` (secret) + `SITE_URL` → 6 saatlik senkron yedeği.
- [ ] Realtime Worker: `cd apps/realtime && wrangler secret put REALTIME_TOKEN_SECRET && wrangler deploy`.
- [ ] Yasal metinler hazır (`/gizlilik`, `/sartlar`, `/topluluk-kurallari`, `/cerezler`, `/dmca`). Yayından önce bir avukata okutmanı öneririm; posta adresin varsa `apps/web/lib/legal/constants.ts` içindeki `address` alanını doldur ve metinleri değiştirdiğinde `LEGAL_LAST_UPDATED` tarihini güncelle.
- [ ] Video kaynakları: yalnızca hakkına sahip olduğun / lisans aldığın içerik; Moderasyon Paneli → Video kaynakları (hak sahibi + belge zorunlu).
