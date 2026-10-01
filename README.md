# Ktanime

Anime izleme günlüğü ve topluluk platformu — mobil-first, PWA-first, Vercel üzerinde.

Kaynak doküman: `ktanime-starter-prompt.md` (yol haritası ve tüm modüller). Karar kayıtları: `docs/adr/`.
Durum: `docs/faz0-plan.md`, `docs/faz1-plan.md`, `docs/faz2-plan.md`…`docs/faz7-plan.md`.

## Gereksinimler
- Node.js 22+ (`.nvmrc`)
- pnpm 10 (`corepack enable` ya da `npm i -g pnpm@10`)

## Kurulum
```bash
pnpm install          # ilk çalıştırmada pnpm-lock.yaml oluşur → repoya ekle
cp .env.example apps/web/.env.local
pnpm dev              # http://localhost:3000
```

Kalite kapıları (CI ile aynı):
```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Veritabanı ve kimlik doğrulama (Faz 1)
1. Neon'da ücretsiz bir proje aç, `DATABASE_URL`'i `apps/web/.env.local`'e yaz; `BETTER_AUTH_SECRET` üret.
2. `pnpm --filter @ktanime/web auth:generate` çıktısını `packages/db/src/schema/auth.ts` ile karşılaştır (ADR 0003).
3. `pnpm db:generate` ve `pnpm db:migrate`.

## Katalog senkronu (Faz 2)
1. `CRON_SECRET` üret ve `.env.local` / Vercel'e ekle.
2. Tablolar oluştuktan sonra `packages/db/sql/001_search.sql`'i bir kez çalıştır.
3. İlk doldurma: `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sync-anilist`
   (her çağrı bütçelidir; katalog birkaç çağrıda dolar). Vercel'de günlük cron `vercel.json`'da tanımlı.

## Yapı
```
apps/web          Next.js uygulaması (App Router)
packages/shared   Saf iş kuralları: yaş kapısı, içerik politikası, şifre/kullanıcı adı, sürüm modeli (testli)
packages/db       Drizzle şeması ve Neon istemcisi
docs/adr          Mimari karar kayıtları
docs/faz0-plan.md Faz 0 kontrol listesi
```
`apps/realtime`   Cloudflare Worker + Durable Objects (presence; DM realtime rölesi Faz 5 kalanında)

## Realtime Worker (Faz 5)
`apps/realtime`, Vercel'e değil **Cloudflare'a** dağıtılır:
```bash
cd apps/realtime
wrangler secret put REALTIME_TOKEN_SECRET   # apps/web'deki DEĞERLE AYNI olmalı
wrangler deploy
```
Sonra `apps/web/.env.local`'e `REALTIME_TOKEN_SECRET` (aynı değer) ve `REALTIME_BASE_URL`
(dağıtılan Worker adresi) eklenir. İkisi de boşsa presence özellikleri sessizce kapalı kalır.
**Mesajlaşma (DM) bilerek kapalı**: uçtan uca şifreleme kütüphanesi bağlanmadan açılmayacak (ADR 0008).

## Vercel'e bağlama (GitHub reposu oluşturulduktan sonra)
1. Vercel'de yeni proje → GitHub reposunu seç.
2. **Root Directory:** `apps/web` · Framework: Next.js.
3. Ortam değişkenleri: `NEXT_PUBLIC_SITE_URL`, `APP_RELEASE_CHANNEL` (Production ve Preview için ayrı).
4. `main` dalını koru: PR + yeşil CI olmadan birleştirme yok.
5. Yalnızca `VERCEL_ENV=production` dağıtımı indekslenir; preview'lar `noindex`.

## İlk yönetici (Faz 7)
`FOUNDER_EMAIL`'e kendi e-postanı yaz, o adresle kayıt olup e-postanı doğrula: ilk izin kontrolünde otomatik
olarak "Kurucu" rolüne atanırsın (mega menüde "Yönetim > Moderasyon Paneli" belirir). Ayrıntı: ADR 0012.

## Kurallar (özet)
- Pinch-zoom kapatılmaz; tüm input'lar ≥ 16 px.
- XP, yetki ve yaş kısıtı sunucuda hesaplanır.
- Video kaynakları son fazda, ayrıca konuşulur; o zamana kadar video toplama/ingest kodu yazılmaz.
- Ücretli servis eklenmez.

## Database migrations (local / GitHub Codespaces)

The database package reads `DATABASE_URL` from the monorepo-root `.env` when you run the root database scripts. The `.env` file is git-ignored and must never be committed.

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:studio
```

For GitHub Codespaces, prefer a repository Codespaces secret named `DATABASE_URL`. An exported environment variable takes precedence over values loaded from `.env`.

After the schema migration, the optional trigram search indexes in `packages/db/sql/001_search.sql` can be applied once with PostgreSQL `psql` if it is installed.
