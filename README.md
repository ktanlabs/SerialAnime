# SerialAnime

Anime izleme günlüğü ve topluluk platformu — mobil-first, PWA-first, Vercel üzerinde.

## Dokümanlar

Tek yürürlükteki doküman **[`docs/proje-gelistirme-talimati.md`](docs/proje-gelistirme-talimati.md)**.
Geliştirme yalnızca bu talimata göre ilerler; çelişkide talimat kazanır. Talimat kullanıcı
tarafından verilmiştir, değiştirilmez.

Bunun dışındaki rehber, ADR, faz planı ve kontrol listesi dosyaları 22 Kasım 2026'da kullanıcı
isteğiyle kaldırıldı. Kararların gerekçeleri artık kodun kendi yorumlarında ve commit
geçmişinde durur; bu README kurulum, yayın ve günlük iş akışını anlatır.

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
apps/mobile         Expo tabanlı Android/iOS uygulaması (web API'sini kullanır)
apps/realtime       Cloudflare Worker + Durable Objects (presence)
packages/shared     Saf iş kuralları (yaş kapısı, şifre, XP …) — testli
packages/db         Drizzle şeması + migration'lar (drizzle/)
scripts/            setup (kurulum), dev, vercel-build, check-imports
docs/               yalnızca proje-gelistirme-talimati.md
```

## Günlük işler

| İş                            | Komut                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| Kalite kapıları (CI ile aynı) | `pnpm check:imports && pnpm lint && pnpm typecheck && pnpm test && pnpm build`                         |
| Şemayı değiştirdikten sonra   | `pnpm db:generate` → oluşan `packages/db/drizzle/` dosyalarını **commit et** (uygulamayı Vercel yapar) |
| Dosya taşıdıktan sonra        | `pnpm check:imports` (bozuk içe aktarmaları saniyeler içinde bulur)                                    |
| Mobil uygulama                | `pnpm mobile`; APK için `pnpm apk`                                                                     |

Migration dosyaları Codespaces'te üretilip repoya girer; Vercel yalnızca uygular, `db:generate` çalıştırmaz.

## Tasarım sistemi

Bütün arayüz tek bir token setinden türetilir (`apps/web/app/globals.css`): OKLCH semantik renkler,
üç tema (açık / koyu / AMOLED), tipografi, yarıçap, gölge ve hareket. Varsayılan koyudur: yayın
platformu düzeni, afişi sayfadan öne çıkarır (neredeyse siyah zemin, ondan bir ton açık kart,
çizgi yerine yüzey farkı). Bileşenler yalnızca token adlarını kullanır (`bg-card`,
`text-muted-foreground`, `border`); sabit renk yazılmaz. Ortak yapı taşları
`apps/web/components/ui/` altındadır (`kit.tsx`, `button`, `card`, `input`, `skeleton`, `sheet`,
`toast`, `RailScroller`). Ana sayfa vitrini tam genişlik `hero-scrim` perdesiyle, raflar
kenara kadar kayan ve masaüstünde oklarla gezilen `poster` kartlarla çalışır. Kullanıcı Ayarlar → Görünüm'den vurgu rengi, yarıçap, yazı ölçeği ve
hareket seviyesini değiştirir; bunlar `--accent-h` ve `data-*` öznitelikleriyle CSS'e yazılır.

Kurallar: mobil önce; dokunma hedefi ≥ 44 px; form alanı metni ≥ 16 px; gövde metni 4.5:1
kontrast; animasyon yalnızca `transform` + `opacity`; saydamlıkla soluklaştırılmış metin yok;
`prefers-reduced-motion` ve "Sakin" tercihi hareketi kapatır.

## Güvenlik başlıkları

Production'da CSP `Content-Security-Policy-Report-Only` olarak gider: ihlaller Vercel log'unda `[csp]` satırı olarak görünür.
Log temizse Vercel'de `CSP_ENFORCE=true` tanımla ve yeniden dağıt. Anonim hata bildirimi saatte en fazla 20 ile sınırlıdır.

## Video kaynakları ve oynatıcı

- Oynatıcı kendi `<video>` tabanlıdır (`components/player/`): hız, altyazı (.vtt), intro atlama, kaldığı yerden devam,
  ilerleme kaydı ve sonraki bölüme geçiş. Kaynak türleri: `file` (MP4/WebM, her tarayıcıda), `hls` (Safari/iOS/Android'de yerel, diğer tarayıcılarda `hls.js`; kaynak sunucu CORS'a izin vermeli),
  `youtube` (nocookie gömme).
- Kaynaklar **Moderasyon Paneli → Video kaynakları** bölümünden eklenir (`catalog.edit` izni). **Hak sahibi ve hakkı belgeleyen kayıt zorunludur**;
  sunucu ve oynatıcı kaydı bunlar olmadan kabul etmez. Kaynak kaydı yoksa bölüm "henüz yok" gösterir.
- Kapatılan kaynak silinmez, nedeniyle arşivde kalır ve otomatik geri açılmaz. Denetim günlüğüne yazılır.
- Yeni oynatıcı sağlayıcısı eklemek: `lib/player/registry.ts` içindeki diziye bir `VideoProvider` eklemek (her sonuç `license` taşımalı).

## Realtime Worker (isteğe bağlı)

`apps/realtime` Vercel'e değil **Cloudflare**'a dağıtılır: `cd apps/realtime && wrangler secret put REALTIME_TOKEN_SECRET && wrangler deploy`,
sonra `.env`'e `REALTIME_TOKEN_SECRET` (aynı değer) ve `REALTIME_BASE_URL` eklenir. Boşsa presence sessizce kapalı kalır.

## İlk yönetici

`FOUNDER_EMAIL`'e e-postanı yaz, o adresle kayıt olup doğrula: ilk izin kontrolünde "Kurucu" rolü atanır.

## Kurallar (özet)

- Pinch-zoom kapatılmaz; tüm input'lar ≥ 16 px. XP, yetki ve yaş kısıtı sunucuda hesaplanır.
- Ücretli servis eklenmez. Video kaynakları yalnızca kullanım hakkı belgelenmiş (`licenseProof`) olanlarla eklenir; DMCA akışı hazırdır.
