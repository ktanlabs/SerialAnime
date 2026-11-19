# Faz 4 — Sosyal: plan ve durum

Çıkış kriteri: gizli hesap sızıntı testleri; feed akıcı.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, henüz çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| Sosyal graf kuralları (görünürlük, takip planı, DM izni, bahsetme çıkarma) + testler | ✅ | 20 testin parçası |
| Gönderi doğrulama, etiket çıkarma, iyimser sayaç + testler | ✅ | |
| Bildirim gruplama (24 sn pencere, yığılabilir/yığılamaz türler) + Türkçe özet + testler | ✅ | |
| Şema: `follows`, `follow_requests`, `blocks`, `mutes`, `posts`, `post_likes`, `post_bookmarks`, `post_mentions`, `notifications`; `user.isPrivate`/`bio` | 🟡 | ADR 0007 |
| Takip et/istek/onayla/reddet/engelle API'leri | 🟡 | |
| Gönderi API'leri: akış (iki sekme), oluştur, sil, yanıtla, beğen, kaydet, repost | 🟡 | |
| Bildirim API'leri (liste, okundu işaretle) | 🟡 | |
| Topluluk sayfası (akış, oluşturma kutusu, sekmeler) | 🟡 | |
| Gönderi konusu sayfası (`/topluluk/gonderi/[id]`, yanıtlar) | 🟡 | |
| Profil sayfası (`/u/[username]`): takip düğmesi, gizli hesap kapısı, gönderiler | 🟡 | |
| Bildirim zili (popover/sheet) ve `/bildirimler` sayfası gerçek veriyle | 🟡 | |
| Ayarlar: gizli hesap anahtarı + bekleyen istekler | 🟡 | Engelleme listesi arayüzü eksik (API hazır) |
| Üst çubuk okunmamış bildirim rozeti (60 sn'de bir yoklama) | 🟡 | Gerçek zamanlı itme Faz 5 |
| Gönderi düzenleme (kendi gönderisi, "düzenlendi" işareti, bahsetme eşitleme; `PATCH /api/posts/[postId]`) | 🟡 | Tarayıcıda doğrulanmadı |
| Alıntılı paylaşım, medya, anket, gruplar | ⬜ | Faz 5+ |
| Playwright e2e: gizli hesap sızıntı testi (API + sayfa), engelleme, bildirim akışı | ⬜ | |
