# Faz 1 — Kimlik: plan ve durum

Çıkış kriteri: kayıt/giriş/passkey e2e; yaş kapısı testleri.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, henüz çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| Yaş kapısı çekirdeği (`parseBirthDate`, `calculateAge`, `getAgeBracket`) + testler | ✅ | 46 testin parçası |
| İçerik politikası (`canViewAdultContent`, `contentFilterFor`, `canViewItem`) + testler | ✅ | Anonim/yaşı bilinmeyen/18 altı/yetişkin matrisi |
| Kullanıcı adı, şifre politikası, HIBP (k-anonymity), e-posta ve doğum adımı doğrulayıcıları + testler | ✅ | |
| Veritabanı şeması (auth tabloları + doğum tarihi + 18+ tercihi) | 🟡 | ADR 0003: CLI çıktısıyla karşılaştır |
| Better Auth yapılandırması, route, istemci | 🟡 | ADR 0003 kontrol listesi |
| Sunucuda 13 yaş kapısı + doğum tarihi değişmezliği | 🟡 | `databaseHooks` |
| Kayıt sihirbazı (3 adım, canlı şifre gücü + sızıntı kontrolü, canlı kullanıcı adı) | 🟡 | |
| Giriş, şifremi unuttum, şifre sıfırla, e-posta doğrulama akışı | 🟡 | |
| Oturuma duyarlı profil özeti ve çıkış | 🟡 | |
| 18+ tercih ayarı (yalnızca doğrulanmış yetişkin, sunucu uç noktası) | 🟡 | |
| Passkey | ⬜ | Paket/API doğrulaması gerekli |
| Google ile giriş + hesap tamamlama kapısı (`/hesabi-tamamla`; yaş kapısı atlanamaz) | 🟡 | ADR 0017; Google Cloud'da OAuth istemcisi gerekir |
| Geçiş anahtarı (passkey) ekleme/silme/ile giriş | 🟡 | `@better-auth/passkey`; şema alanları doğrulanmadı |
| Görünmez Turnstile | ⬜ | |
| Redis (Upstash) istek sınırı: arama 60/dk; Redis yoksa bellek içi | 🟡 | `lib/system/rate-limit.ts`; giriş sınırı Better Auth'ta |
| Favori türler adımı | ⬜ | Katalog (Faz 2) gelince |
| Açık oturum/cihaz yönetimi (Ayarlar → Oturumlar: listele, tek tek ya da toplu kapat; IP gösterilmez) | 🟡 | Better Auth `listSessions`/`revokeSession`/`revokeOtherSessions`; tarayıcıda doğrulanmadı. Şifre değiştirme (Ayarlar → Şifre; mevcut şifre + politika + sızıntı kontrolü, diğer oturumlar kapanır) 🟡; e-posta değiştirme (Ayarlar → E-posta; iki aşamalı: mevcut adrese onay, yeni adrese doğrulama; Better Auth `changeEmail`) 🟡 |
| Asgari yasal sayfalar (metinler avukat incelemesi sonrası) | ⬜ | Şimdilik "yakında" sayfaları, noindex |
| Playwright e2e + axe (kayıt/giriş akışları) | ⬜ | |
