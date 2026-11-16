# SerialAnime

Anime izleme günlüğü ve topluluk platformu — mobil-first, PWA-first, Vercel üzerinde.

## Çalışma düzeni

1. Repoyu GitHub'a yükle → **Code → Codespaces → Create codespace**. pnpm ve bağımlılıklar kendiliğinden kurulur; hiçbir şey sorulmaz.
2. Kodu Codespaces'te düzenle, GitHub'a gönder. Gerisini Vercel yapar.
3. **Ortam değişkenleri yalnızca Vercel'de** (Settings → Environment Variables). Yerel `.env` dosyası okunmaz; Codespaces'te
   veritabanı migration'ı da çalıştırılmaz.

## Vercel'e yayınlama

1. Vercel → yeni proje → GitHub reposu. **Root Directory: `apps/web`** (derleme ve cron ayarları `apps/web/vercel.json`'da).
2. Ortam değişkenleri (Production ve Preview ayrı): `DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`,
   `FOUNDER_EMAIL`; diğerleri için `.env.example`'a bak. Site adresi için değişken GEREKMEZ: Vercel'in sistem değişkenlerinden
   (`VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`) otomatik bulunur (`apps/web/lib/core/site.ts`); özel adres için `NEXT_PUBLIC_SITE_URL`.
3. `main`'e push → Vercel derler. **Production** derlemesi migration'ları kendiliğinden uygular, adresi Vercel ortam
   değişkenlerinden okur (`scripts/vercel-build.mjs` → `packages/db/scripts/migrate.mjs`; Neon "unpooled" adresi
   `DATABASE_URL_UNPOOLED` varsa önceliklidir). Migration başarısız olursa derleme durur ve log'da `[migrate]` satırları nedeni gösterir.
   Preview'lar veritabanına dokunmaz (istenirse Vercel'de `RUN_MIGRATIONS=1`).
   Geçmiş migration dosyalarının hash'ine göre izlenir; şema zaten kuruluysa eksikler tamamlanır, mevcutlara dokunulmaz.

## Zamanlanmış işler (cron)

- `/api/cron/sync-anilist`: katalog + yayın takvimi senkronu. Vercel Cron günde bir (04:00 UTC) çağırır.
- `CRON_SECRET` tanımlıysa `Authorization: Bearer` zorunludur; tanımsızsa yalnızca Vercel Cron çağrısı kabul edilir
  ve iş en fazla 6 saatte bir çalışır. Mantık: `apps/web/lib/system/cron.ts`.
- İsteğe bağlı sık tetikleyici: `.github/workflows/cron-sync.yml` (başındaki yorumlara bak).
- Hata ayıklama: Vercel → Settings → Cron Jobs → **Run** ya da Logs'ta `[cron]` ara.

## Yapı

```
apps/mobile         Capacitor + React mobil uygulama (Android APK + imzasız iOS IPA)
apps/tv             Capacitor + React Android TV uygulaması (kumanda arayüzü)
packages/app-core   Mobil/TV ortak çekirdeği: tema tokenları, site API istemcisi, oturum, poster
apps/web            Next.js uygulaması (App Router)
  app/              sayfalar ve API rotaları (URL'ler Türkçe: /takvim, /listelerim …)
  components/       arayüz bileşenleri — özellik klasörlerine göre
  lib/              sunucu/istemci mantığı — alana göre:
    core/           http, routes, site, cn, hooks, theme, settings, email
    auth/           kimlik, oturum (viewer), izin kontrolü (rbac)
    catalog/        katalog sorguları, AniList/Jikan istemcileri, senkron
    community/      gönderi, yorum, sosyal graf, bildirim, realtime, e2ee sözleşmesi
    library/        kütüphane, özel listeler
    engagement/     XP/market/rozet (gamification), davet, wrapped
    moderation/     rapor, yaptırım, DMCA, hata bildirimi, denetim günlüğü
    integrations/   MyAnimeList
    player/         oynatıcı arayüz sözleşmesi (PlayerAdapter/VideoProvider)
    system/         sürüm kayıtları, cron kapısı
apps/realtime       Cloudflare Worker + Durable Objects (presence)
packages/shared     Saf iş kuralları (yaş kapısı, şifre, XP …) — testli
apps/web/lib/content   blog ve duyuru sorguları
packages/db         Drizzle şeması + migration'lar (drizzle/)
scripts/            setup (kurulum), dev, vercel-build, check-imports
docs/               ADR'ler (adr/), faz planları (plans/), başlangıç promptu
```

## Günlük işler

| İş | Komut |
|---|---|
| Kalite kapıları (CI ile aynı) | `pnpm check:imports && pnpm lint && pnpm typecheck && pnpm test && pnpm build` |
| Şemayı değiştirdikten sonra | `pnpm db:generate` → oluşan `packages/db/drizzle/` dosyalarını **commit et** (uygulamayı Vercel yapar) |
| Dosya taşıdıktan sonra | `pnpm check:imports` (bozuk içe aktarmaları saniyeler içinde bulur) |

Migration dosyaları Codespaces'te üretilip repoya girer; Vercel yalnızca uygular, `db:generate` çalıştırmaz.

## Mobil ve TV uygulamaları

Site arayüzünden ayrı, native kabuklar: `apps/mobile` (Android + iOS) ve `apps/tv` (Android TV).
İkisi de `packages/app-core` içindeki aynı tema tokenlarını kullanır ve **sitenin kendi backend'ine**
bağlanır: katalog, kitaplık, ilerleme ve oturum sitenin uçlarından gelir (`apps/web/app/api/app/*`,
Better Auth `bearer()` eklentisi). Bu uçlar sitenin parçası olduğu için site dağıtıldığında canlıya çıkar.

```bash
node scripts/build-android.mjs   # mobil + TV APK (artifacts/apk)
node scripts/build-ios-unsigned.mjs  # imzasız IPA — yalnızca macOS/Xcode
```

İmzasız IPA Linux'ta derlenemez; `.github/workflows/apps.yml` macOS işi aynı çıktıyı artifact
olarak üretir. Ayrıntı, özellik listesi ve yol haritası: `docs/mobile/README.md`.

## Güvenlik başlıkları

Production'da CSP `Content-Security-Policy-Report-Only` olarak gider: ihlaller Vercel log'unda `[csp]` satırı olarak görünür.
Log temizse Vercel'de `CSP_ENFORCE=true` tanımla ve yeniden dağıt (ADR 0015). Anonim hata bildirimi saatte en fazla 20 ile sınırlıdır.

## Video kaynakları ve oynatıcı

- Oynatıcı kendi `<video>` tabanlıdır (`components/player/VideoPlayer.tsx`): hız, altyazı (.vtt), intro atlama, kaldığı yerden devam,
  ilerleme kaydı ve sonraki bölüme geçiş. Kaynak türleri: `file` (MP4/WebM, her tarayıcıda), `hls` (Safari/iOS/Android'de yerel, diğer tarayıcılarda `hls.js`; kaynak sunucu CORS'a izin vermeli),
  `youtube` (nocookie gömme).
- Kaynaklar **Moderasyon Paneli → Video kaynakları** bölümünden eklenir (`catalog.edit` izni). **Hak sahibi ve hakkı belgeleyen kayıt zorunludur**;
  sunucu ve oynatıcı kaydı bunlar olmadan kabul etmez. Kaynak kaydı yoksa bölüm "henüz yok" gösterir.
- Kapatılan kaynak silinmez, nedeniyle arşivde kalır ve otomatik geri açılmaz. Denetim günlüğüne yazılır.
- Yeni oynatıcı sağlayıcısı eklemek: `lib/player/registry.ts` içindeki diziye bir `VideoProvider` eklemek (her sonuç `license` taşımalı).

## Realtime Worker (isteğe bağlı)

`apps/realtime` Vercel'e değil **Cloudflare**'a dağıtılır: `cd apps/realtime && wrangler secret put REALTIME_TOKEN_SECRET && wrangler deploy`,
sonra `.env`'e `REALTIME_TOKEN_SECRET` (aynı değer) ve `REALTIME_BASE_URL` eklenir. Boşsa presence sessizce kapalı kalır.
Ayrıntı: `docs/adr/0008-*.md`.

## İlk yönetici

`FOUNDER_EMAIL`'e e-postanı yaz, o adresle kayıt olup doğrula: ilk izin kontrolünde "Kurucu" rolü atanır (ADR 0012).

## Kurallar (özet)

- Pinch-zoom kapatılmaz; tüm input'lar ≥ 16 px. XP, yetki ve yaş kısıtı sunucuda hesaplanır.
- Ücretli servis eklenmez. Video kaynakları yalnızca kullanım hakkı belgelenmiş (`licenseProof`) olanlarla eklenir; DMCA akışı hazırdır.
