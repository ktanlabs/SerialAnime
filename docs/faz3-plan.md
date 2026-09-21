# Faz 3 — Kütüphane: plan ve durum

Çıkış kriteri: puan/yorum/liste/ilerleme çoklu cihazda tutarlı.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, henüz çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| Puan (yarım adım), dokunma mantığı, ortalama + testler | ✅ | |
| Kütüphane durumu/ilerleme tutarlılık kuralları + testler | ✅ | |
| Yorum doğrulama, ağaç kurma, derinlik düzleştirme, silinmişleri budama + testler | ✅ | döngü/bozuk veri güvenli |
| Göreli zaman ("5 dk önce") + testler | ✅ | |
| Şema: `library_entries`, `comments` | 🟡 | ADR 0005 |
| `PUT/GET /api/library/[animeId]` (sunucuda doğrulama, 18+ kontrolü, boş kaydı silme) | 🟡 | |
| `GET/POST/DELETE /api/comments` (oran sınırı, yumuşak silme, yalnızca sahibi siler) | 🟡 | |
| Anime sayfası: durum sheet'i, ilerleme sayacı, yıldız puan, beğen, kaydet (iyimser + sıralı istek) | 🟡 | |
| Anime sayfası: yorumlar (yanıt, spoiler bulanıklığı, silme) | 🟡 | |
| Listelerim sayfası (durum sekmeleri, beğendiklerim, kaydettiklerim) | 🟡 | |
| Özel listeler (oluştur, sırala, paylaş, herkese açık/özel) | ⬜ | Sıradaki iş |
| Bölüm sayfaları, `PlayerAdapter`/`VideoProvider` arayüzü, izleme ilerlemesi (saniye bazlı), intro atlama/otomatik sonraki ayarları | ⬜ | Video kaynağı yok; yalnızca arayüz ve trailer |
| Bölüm başına yorumlar (API hazır: `episode` parametresi) | ⬜ | Bölüm sayfası gelince |
| Yorum beğenisi, düzenleme, raporlama | ⬜ | Faz 4 / 7 |
| Playwright e2e + eşzamanlı cihaz tutarlılığı testi | ⬜ | |
