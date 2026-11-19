# Faz 2 — Katalog: plan ve durum

Çıkış kriteri: senkron çalışıyor; anime sayfaları; takvim doğru.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, henüz çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| AniList → veritabanı eşlemesi (`mapAniListMedia`), slug, açıklama temizleme, güvenli görsel/YouTube doğrulama + testler | ✅ | 76 testin parçası |
| Sezon hesabı, MAL derecesi ayrıştırma (R+/Rx → 18+), yaş etiketi + testler | ✅ | |
| Takvim gruplama (yerel gün, saat dilimi) + testler | ✅ | Europe/Istanbul, UTC, LA senaryoları |
| Katalog şeması (`anime`, `airing_schedule`, `sync_state`) + arama SQL'i | 🟡 | ADR 0004 |
| AniList istemcisi (oran sınırı, geri çekilme), Jikan istemcisi | 🟡 | |
| Senkron motoru + korumalı cron uç noktası + `vercel.json` | 🟡 | Günde 1 kez |
| Veri erişimi (`lib/catalog.ts`): her sorguda 18+ filtresi | 🟡 | |
| Ana Sayfa: Trend, Bu sezon, Yaklaşan bölümler | 🟡 | |
| Anime detay sayfası (meta, JSON-LD, fragman, 18+ kapısı, kanonik yönlendirme) | 🟡 | |
| Yayın takvimi sayfası (yerel saat) | 🟡 | |
| Canlı arama (Anime sekmesi) | 🟡 | Redis oran sınırı ⬜ |
| `sitemap.xml` ve `robots.txt` (18+ hariç, preview noindex) | 🟡 | |
| Playwright e2e (arama, detay, takvim, 18+ sızıntı testi) | ⬜ | Veritabanı tohum verisi gerekir |
| Tür / sezon / yıl / biçim filtreli liste sayfası (`/anime`, sayfalı, 18+ filtreli) | 🟡 | `parseBrowseFilters` testli; ana sayfadan "Tüm animeler" bağlantısı |
| "Yakında" için ilişkili animeler, karakterler | ⬜ | Faz 3+ |
