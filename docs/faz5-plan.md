# Faz 5 — Realtime ve DM: plan ve durum

Çıkış kriteri (starter prompt): DB'de düz metin yok; < 300 ms teslim. **Bu turda DM bilerek açılmadı**
(E2EE kütüphanesi bağlanmadan mesajlaşma UI'ı gösterilmiyor) — bkz. ADR 0008.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, çalıştırılıp doğrulanmadı (bu ortamda ağ/CLI yok) · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| `apps/realtime` iskeleti (package.json, tsconfig, wrangler.toml) | 🟡 | Hiç dağıtılmadı |
| Bağlantı token'ı: üretim (Next.js) + doğrulama (Worker), HMAC-SHA256 | 🟡 | ADR 0008 madde 3–4 |
| `UserHub` Durable Object (presence, Hibernation API) | 🟡 | ADR 0008 madde 1 |
| `ChatRoom` Durable Object (saf yayıncı-abone, mesaj saklamaz) | 🟡 | |
| Worker giriş noktası (`/connect/presence`, `/connect/chat/:id`, `/presence/:id/status`, `/rooms/:id/broadcast`, CORS) | 🟡 | |
| `/api/realtime/token` (yalnızca `scope=presence` açık) | 🟡 | `chat` kapsamı oda üyeliği doğrulanınca açılacak |
| Sunucu tarafı presence okuma (`getPresence`, sessiz `null` düşüşü) | 🟡 | |
| Profilde yeşil çevrimiçi noktası + Ayarlar'da kapatma anahtarı (`showOnlineStatus`) | 🟡 | |
| DM şeması: `devices`, `one_time_prekeys`, `conversations`, `conversation_members`, `messages` (yalnızca ciphertext) | 🟡 | |
| E2EE sözleşmesi (`E2eeAdapter`/`E2eeSession`) — kripto matematiği YOK, kütüphane bağlantısı bekliyor | ✅ | Bilinçli olarak boş |
| `/mesajlar` sayfası: şifreleme bağlanana kadar dürüst "hazırlanıyor" durumu | ✅ | |
| Signal protokolü kütüphanesi seçimi ve entegrasyonu | ⬜ | Ayrı ADR ile |
| Mesaj gönder/al API'leri, okundu bilgisi, yazıyor göstergesi | ⬜ | Kütüphane seçilmeden yazılmaz |
| Mesaj isteği kutusu (gizli hesap / takip etmeyen) | ⬜ | Kural hazır (`canSendDirectMessage`, ADR 0007) |
| `apps/realtime`'ın gerçek Cloudflare hesabına dağıtımı ve uçtan uca test | ⬜ | Bu ortamda yapılamaz |
| Birlikte izleme (Modül 13) — aynı `ChatRoom` altyapısını kullanacak | ⬜ | Video kaynağı kararına bağlı (Faz 9) |
