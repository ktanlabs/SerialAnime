# ADR 0016 — Blog, duyuru çubuğu, özellik bayrakları ve istek sınırı

- Durum: kabul edildi (uygulama doğrulanmadı)
- Tarih: 2026-11-07

## Karar
- **Blog:** `blog_posts` tablosu; gövde, ham HTML içermeyen küçük bir Markdown alt kümesidir (`parseMarkdown`) ve React ile kaçışlanarak basılır
  (`dangerouslySetInnerHTML` yok). Bağlantılar yalnızca `https://` ya da `/yol`. Yazma ekranı `/blog/yonetim` ve `blog.publish` izniyle sınırlıdır;
  `MODERATION_ENTRY_PERMISSIONS` BİLİNÇLİ olarak genişletilmedi (Blog Yazarı moderasyon paneline/denetim günlüğüne girmez). Yayınlanmış yazının
  adresi (slug) değişmez.
- **Duyuru çubuğu:** `announcements` tablosu; herkese açık `/api/announcement` 60 sn önbelleğe alınır (her ziyaretçi veritabanına inmez, kök düzen
  dinamik olmaz). Kullanıcı kapatınca o duyuru cihazda bir daha gösterilmez. Yönetim: `flags.edit`.
- **Özellik bayrakları:** `feature_flags`; yalnızca üç acil durum anahtarı (kayıt, yorum, gönderi). Satır yoksa ya da veritabanı hatasında VARSAYILAN
  (açık) geçerlidir: bayrak altyapısı hatası siteyi kapatmaz. 15 sn bellek önbelleği.
- **İstek sınırı:** `lib/system/rate-limit.ts` — Upstash Redis REST (varsa) ya da bellek içi sayaç. İstemci IP'si HMAC ile özetlenir, yalnızca pencere
  süresince tutulur; ham IP yazılmaz. Şimdilik yalnızca arama (60/dk). Giriş sınırı Better Auth'un yerleşik sınırlayıcısındadır.
- **Bilerek yapılmayanlar:** XP/görev/market tanımlarının yönetim ekranı (tanımlar kodda ve sürüm denetiminde; veritabanına taşımak ayrı bir refactor),
  Google/Discord girişi (doğum tarihi/yaş kapısı sosyal kayıtta atlanır; ayrı bir tamamlama akışı gerekir), passkey (ek paket), mesajlaşma E2EE ve
  birlikte izleme (gerçek altyapı ve kriptografi seçimi gerekir), Playwright e2e (kurulum ve çalıştırma ortamı gerekir).
