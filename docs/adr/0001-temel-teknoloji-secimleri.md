# ADR 0001 — Temel teknoloji seçimleri

- Durum: kabul edildi
- Tarih: 2026-09-20
- Faz: 0

## Bağlam
SerialAnime mobil-first, SEO'ya duyarlı, gerçek zamanlı özellikleri olan ve **tamamen ücretsiz katmanlarda**
çalışması gereken bir platform. Vercel üzerinde yayınlanacak.

## Karar
- **Next.js (App Router) + TypeScript strict**: SEO, OG kartları ve ISR için sunucu render şart; SPA uygun değil.
- **Tailwind v4 + Radix UI primitives**: token tabanlı tema, erişilebilir etkileşim (odak tuzağı, Esc, aria).
- **pnpm + Turborepo monorepo**: `apps/web`, `packages/shared`; `apps/realtime` Faz 5'te eklenir.
- **PostgreSQL (Neon) + Drizzle**, **Upstash Redis**, **Cloudflare R2**: ücretsiz katmanlı, sunucusuz uyumlu.
- **Realtime: Cloudflare Workers + Durable Objects (Hibernation API)**: Vercel'de kalıcı WebSocket için
  uygun değil (fonksiyon süre sınırı, beta); Cloudflare free planda limit aşımında işlemler hata verir, fatura oluşmaz.
- **Zamanlanmış işler: Cloudflare Cron Triggers**: Vercel Hobby cron sınırlı.
- **Anime verisi: AniList (birincil)**, Jikan (MAL), TMDB (opsiyonel).
- **Yazı tipleri**: Bricolage Grotesque (başlık) + Figtree (gövde), `next/font` ile self-host, `latin-ext` alt kümesi.

## Alternatifler
- Vite SPA: SEO/OG için yetersiz.
- Supabase Realtime: ücretsiz planda 200 eşzamanlı bağlantı sınırı, hareketsiz projede duraklama.
- Vercel native WebSocket: beta ve süre sınırlı.

## Sonuçlar
- İki platform (Vercel + Cloudflare) yönetilir; sırlar iki yerde tutulur (`.env.example` her ikisini belgeler).
- Sürüm numaraları `package.json` içinde aralık olarak yazıldı; ilk `pnpm install` ile kilit dosyası oluşur
  ve repoya eklenir. **Kütüphane API'leri kullanılmadan önce güncel dokümanla doğrulanır.**
- Vercel Hobby planı ticari olmayan kullanım içindir; gelir modeli eklenmeden önce plan yeniden değerlendirilir.
