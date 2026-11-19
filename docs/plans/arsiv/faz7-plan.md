# Faz 7 — Yönetim: plan ve durum

Çıkış kriteri: rol matrisi testli; güncelleme e2e; iki istemcili senkron.

Durum: ✅ yazıldı ve çalıştırıldı · 🟡 yazıldı, çalıştırılıp doğrulanmadı · ⬜ yapılacak

| Madde | Durum | Not |
|---|---|---|
| İzin listesi, sistem rolleri, `hasPermission`/`hasAnyPermission` + testler | ✅ | 6 testin parçası |
| Rapor sebepleri/durumları/doğrulama + testler | ✅ | |
| Yaptırım türleri, aktiflik hesabı, ban/mute türetme + testler | ✅ | Süresi dolan/kaldırılan yaptırımlar test edildi |
| Şema: `roles`, `user_roles`, `audit_log`, `reports`, `user_sanctions` | 🟡 | ADR 0012 |
| RBAC sunucu mantığı, `FOUNDER_EMAIL` ilk yönetici akışı, `requirePermission` kapısı | 🟡 | |
| Denetim günlüğü (yalnızca ekleme) | 🟡 | |
| Rapor oluşturma (kullanıcı) + Şikayet et arayüzü (gönderi/yorum) | 🟡 | |
| Rapor kuyruğu + karar verme (reddet / içeriği kaldır) API'leri ve arayüz | 🟡 | İçerik önizlemesi yok |
| Yaptırım verme/listeleme API'leri; ban = oturum çözülmez, mute = paylaşım engeli | 🟡 | **Arayüz yok** |
| Rol oluşturma/atama/geri alma API'leri | 🟡 | **Arayüz yok** |
| Mega menüde yetkiye göre Moderasyon Paneli girişi | 🟡 | |
| Denetim günlüğü görüntüleme (salt okunur) | ✅ | |
| Yaptırım formu ve rol yöneticisi (oluştur/ata/geri al) arayüzü | ✅ | Yaptırımı erken kaldırma, rol silme/düzenleme yok |
| Güncelleme sisteminin DB'li hali: `releases` tablosu, yönlü karşılaştırma (`shouldPromptUpdate`), döngü koruması, danışma kilidiyle sürüm artışı, yalnızca production'dan yayınlama | ✅ | ADR 0013 |
| Sürüm Notları sayfası (herkese açık) + Moderasyon Paneli'nde yayınlama formu | ✅ | |
| DMCA talep formu + kuyruk (kabul/ret/karşı bildirim durumu) | ✅ | ADR 0014 |
| Hata Bildir sayfası (anonim, sürüm/derleme otomatik) + hata triyaj kuyruğu | ✅ | Anonim gönderimde sınır yok (Turnstile bekliyor) |
| DMCA politikası, Gizlilik Politikası, Kullanım Şartları, Topluluk Kuralları METİNLERİ | ⬜ | **Bilinçli olarak yazılmadı — avukat incelemesi gerekli** |
| DMCA kabul → eşleşen video kaynaklarını otomatik kapatma (bölüm/anime/video adresi) | 🟡 | `extractDmcaTargets` testli; kayıt silinmez, otomatik geri açılmaz |
| Video kaynakları: yönetim paneli, lisans belgesi zorunlu, kendi oynatıcı (dosya/HLS/YouTube) | 🟡 | HLS yalnızca Safari/iOS/Android'de yerel; masaüstü için hls.js bekliyor |
| DMCA karşı bildirim toplama akışı | ⬜ | Hukuki içerik gerektirir |
| Blog: yazma/yayınlama (`/blog/yonetim`, `blog.publish`), herkese açık `/blog`, güvenli Markdown alt kümesi | 🟡 | `parseMarkdown` testli; tarayıcıda doğrulanmadı |
| Özellik bayrakları (kayıt/yorum/gönderi acil kapatma) + duyuru çubuğu yönetimi (Moderasyon Paneli; `flags.edit`) | 🟡 | ADR 0016; tarayıcıda doğrulanmadı |
| XP/görev/market yönetim ekranları | ⬜ | Bilerek yapılmadı: tanımlar kodda (ADR 0016) |
| Grup sohbetleri (E2EE kütüphanesine bağlı — Faz 5'in çözülmemiş kısmı) | ⬜ | |
| Birlikte izleme (Modül 13) | ⬜ | Video kaynağı kararına bağlı (Faz 9) |
| Playwright e2e: rol matrisi (yetkisiz erişimin reddi), yaptırım uygulaması, `FOUNDER_EMAIL` akışı | ⬜ | |
