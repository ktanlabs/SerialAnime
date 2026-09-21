# ADR 0004 — Katalog ve veri senkronu

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 2

## Bağlam
Anime kataloğu tamamen ücretsiz katmanlarda, 18+ kapısına uyumlu ve hızlı çalışmalı. AniList anonim oran sınırı
~30 istek/dk; sayfalar canlı çağrı yapamaz.

## Karar
- **Kaynak:** AniList birincil; **MAL yaş derecesi** Jikan'dan. AniList `isAdult` tek başına yetmez (ör. hafif
  çıplaklık içeren yapımlar `false` gelebilir): **MAL derecesi R+ veya Rx ise kayıt 18+ sayılır.** `is_adult`
  yalnızca yükselir, senkron onu asla düşürmez.
- **Senkron:** `/api/cron/sync-anilist` (Bearer sırrı ile korunur; sır yoksa uç nokta kapalı). Her çalıştırma bütçeli:
  trend, bu sezon, sonraki sezon, 7 günlük yayın takvimi, 2 sayfa geriye dönük doldurma, en fazla 25 MAL derecesi.
  İstekler arası bekleme uygulanır, oran sınırında çalıştırma erken biter, imleç `sync_state`'te saklanır.
  Tetikleyici: Vercel Cron günde 1 kez (Hobby sınırı). Daha sık tazeleme gerekirse Cloudflare Cron aynı uç noktayı çağırır.
- **18+ kayıtlar varsayılan olarak hiç çekilmez** (`CATALOG_INCLUDE_ADULT=false`). Yine de tüm sorgular `contentPolicy`
  filtresinden geçer; sonradan açılırsa ek kod gerekmez.
- **18+ kayıt sayfası:** yetkisiz izleyiciye içerik gönderilmez (`AgeRestricted`), meta veride başlık/özet/görsel yok,
  `noindex`, site haritasında yok.
- **Görseller `unoptimized`:** Vercel görsel optimizasyon kotası ücretsiz katmanda katalog için yetersiz olur; AniList
  CDN zaten uygun boyutta sunar. Bedeli: kendi WebP/AVIF dönüşümümüz yok (Faz 8'de ölçülüp yeniden değerlendirilir).
- **Fragman:** tıklayınca yüklenen `youtube-nocookie` (sayfa açılırken üçüncü taraf isteği yok).
- **Sayfalar dinamik:** içerik izleyiciye göre değişir. Adult olmayan sayfaların ISR'ı Faz 8'de performans ölçümüyle eklenecek.
- **Arama:** ILIKE + başlık öneki önceliği; `pg_trgm` GIN indeksleri `packages/db/sql/001_search.sql` ile elle kurulur.

## Bilinen açık / risk
- **MAL derecesi henüz alınmamış yeni kayıtlar** (R+ olabilecek) enrich edilene kadar 13–17 yaş grubuna görünebilir.
  Hafifletme: enrich popülerlik sırasıyla her çalıştırmada 25 kayıt. Sıkı seçenek: derecesi bilinmeyenleri
  18 yaş altına gizlemek (katalog boyutuna göre karar verilecek).
- AniList kullanım şartları (ticari kullanım, atıf) ve Jikan adil kullanım kuralları yayından önce doğrulanmalı.
- Anonim ziyaretçi 18+ göremez (yaşı doğrulanamaz); bu bilinçli bir üründür.

## Doğrulanması ZORUNLU olanlar (ilk `pnpm install` sonrası)
1. AniList sorgu alanları ve `Page.airingSchedules` argümanları (https://anilist.co/graphiql).
2. `generatedAlwaysAsIdentity()`, `index().using("gin", ...)` ve `set` içinde `excluded."kolon"` kullanımının
   seçilen `drizzle-orm` / `drizzle-kit` sürümünde çalışması; `pnpm db:generate` çıktısının gözden geçirilmesi.
3. `permanentRedirect`, `next/image` `unoptimized`, `Promise` tipli `params/searchParams` (Next 16).
4. Vercel Hobby'de cron sıklığı ve `maxDuration` üst sınırı.
5. `001_search.sql`'in tablo oluştuktan sonra çalıştırılması.
6. Tailwind `line-clamp-*`, `snap-*`, `aspect-[2/3]` yardımcılarının v4'te çalışması.
