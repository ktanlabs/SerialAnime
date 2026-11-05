# Faz 6 — Oyunlaştırma: plan ve durum

Çıkış kriteri: XP idempotency; market atomik; Wrapped kartı.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| Seviye eğrisi (`xpForLevel`, `levelFromXp`) + testler | ✅ | 6 testin parçası |
| Görev tanımları, ilerleme mantığı, ISO hafta anahtarı + testler | ✅ | Yıl sınırı test edildi |
| Market kataloğu, satın alma planı (`planPurchase`) + testler | ✅ | |
| Şema: `xp_events`, `credit_ledger`, `quest_event_log`, `user_quests`, `purchases`, `equipped_items`, `badges`, `user_badges` | 🟡 | ADR 0009 |
| Sunucu: `awardXp`/`awardCredits`/`awardDailyCappedXp`/`awardOncePerItemDailyCapped`, `recordQuestEvent`, `purchaseMarketItem` (transaction) | 🟡 | |
| XP kancaları: gönderi (günde 3), yorum (günde 5), bölüm izleme (günde 15 farklı bölüm, ömür boyu tekil), takip, liste oluşturma, puan verme | 🟡 | |
| API: `/api/xp`, `/api/quests`, `/api/market`, `/api/market/purchase`, `/api/market/equip` | 🟡 | |
| Görevler sayfası (dönem bazlı gruplu liste) | 🟡 | |
| XP Market sayfası (satın al/kuşan, bakiye) | 🟡 | |
| Profilde seviye çubuğu + kuşanılan gradyan banner'ı | 🟡 | |
| Rozetler: tanımlar, koşul değerlendirmesi (toplam sayım), profil vitrini | ✅ | ADR 0010; kod tamamlandı, DB'de çalıştırılmadı |
| Davet sistemi: kod üretimi, paylaşım sayfası, çift taraflı ödül, tekil kullanım garantisi | ✅ | ADR 0010 — ödül tetikleme akışı bilinçli basitleştirme içeriyor |
| Aylık Wrapped: hesaplama (tembel+önbellek), API, sayfa, 9:16 paylaşılabilir kart, profilde özet | ✅ | ADR 0011 |
| Ayarlar: oynatıcı tercihleri (otomatik intro/sonraki bölüm), Wrapped görünürlük anahtarı | ✅ | |
| MyAnimeList bağlama (OAuth PKCE, yalnızca bağlantı — içe aktarma yok) | ✅ | ADR 0011 — PKCE detayı gerçekten doğrulandı |
| MAL liste içe aktarma (tek yönlü; ayarlardan "Listemi içe aktar"): durum/puan/bölüm/tarih eşleme, katalogda olmayanları AniList'ten ekleme, mevcut kayıtlara dokunmaz | 🟡 | `mapMalEntry` testli; MAL ve AniList uçları gerçek hesapla doğrulanmadı. İki yönlü eşitleme ⬜ |
| Playwright e2e: idempotency (aynı isteği iki kez atma), satın alma yarış koşulu testi, davet akışı, Wrapped hesaplama, MAL OAuth uçtan uca | ⬜ | |
