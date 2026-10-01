# ADR 0012 — RBAC, moderasyon raporları ve kullanıcı yaptırımları

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 7 (kısmi — moderasyonun çekirdeği hazır; güncelleme sistemi, DMCA, blog, gruplar açık)

## Karar
- **İzinler kod içinde sabit (`PERMISSIONS`), roller veritabanında** — admin panelinden yeni rol +
  izin kombinasyonu tanımlanabilir, ama izinlerin kendisi yalnızca bir dağıtımla eklenir. Sistem
  rolleri (Kurucu, Moderatör, Editör, Blog Yazarı) `isSystem = true` olarak ilk kullanımda oluşturulur.
- **İki katmanlı yetki kontrolü:** "raporları incele" (`reports.review`) tek başına içerik silme
  yetkisi VERMEZ — `remove_content` eylemi ayrıca `content.remove` izni ister. Aynı şekilde her yaptırım
  türü kendi iznini gerektirir (`warn`→`users.warn`, `mute`→`users.mute`, `temp_ban`/`perma_ban`→`users.ban`).
- **İlk yönetici sorunu ve çözümü:** roller `roles.manage` izni gerektirir ama başlangıçta kimsede yok.
  `FOUNDER_EMAIL` ortam değişkeniyle eşleşen VE e-postasını doğrulamış kullanıcı ilk izin
  kontrolünde otomatik olarak Kurucu olur. Güvenlik e-posta doğrulamasının zorunlu olmasına
  dayanıyor (yalnızca o gelen kutusuna erişimi olan kişi hesabı doğrulayabilir). Değişken
  tanımsızsa hiç kimse otomatik yönetici olmaz.
- **Denetim günlüğü yalnızca EKLER** (`lib/audit.ts`'te güncelleme/silme fonksiyonu YOK ve
  eklenmeyecek). Rol oluşturma/atama/geri alma, rapor kararı ve yaptırım verme kaydedilir.
- **Yaptırım uygulaması — tek karar noktası `sessionUserFromHeaders`:**
  - **Aktif ban** (geçici/kalıcı): fonksiyon `null` döner → kullanıcı çerezi geçerli olsa bile platformda
    hiçbir kimlikli işlem yapamaz (anonim gibi davranılır).
  - **Aktif mute**: oturum normal döner, yalnızca `muted` işaretlenir; gönderi/yorum oluşturma uç
    noktaları `403 muted` verir. Kullanıcı göz atabilir, ayarlarını değiştirebilir.
  - Uyarı hiçbir şeyi engellemez, yalnızca kayda geçer.
- **Bilinen maliyet:** ban/mute kontrolü, kimlik doğrulamanın HER isteğinde ek bir veritabanı sorgusu
  demektir. Küçük ölçekte kabul edilebilir; büyüyünce yaptırım durumu kısa ömürlü önbelleğe
  (ör. Upstash Redis, 60 sn) alınmalı — bu, yaptırımın en fazla 60 sn gecikmeyle etkili olması
  demektir ve o noktada bilinçli bir ödün olarak değerlendirilecek.
- **Rapor hedefleri serbest metinle tutulur** (`targetType`/`targetId`), yabancı anahtarla değil: tek bir
  kuyrukta gönderi, yorum, kullanıcı ve liste raporları toplansın diye. Bedeli: hedef silinirse rapor
  "sahipsiz" kalabilir (moderatör arayüzü şu an yalnızca kimliği gösteriyor, içerik önizlemesi yok).

## Yazılırken yakalanan hata
`revokeRole`'da ilk taslakta `eq(a) && eq(b)` yazılmıştı — Drizzle koşulları bir nesne olduğundan
`&&` yalnızca ikincisini döndürür ve `DELETE`, bir kullanıcı yerine O ROLE SAHİP TÜM KULLANICILARDAN
rolü silerdi. `and(...)` ile düzeltildi; ardından tüm koda bu kalıbın başka bir yerde olup olmadığını
bulan bir tarama eklendi (doğrulama komutunda çalışıyor, başka örnek bulunmadı).

## Sonraki
- Moderasyon paneli arayüzü şu an yalnızca rapor kuyruğunu gösteriyor: yaptırım verme, rol yönetimi,
  denetim günlüğü görüntüleme ekranları YOK (API'leri hazır).
- Rapor kartında içerik önizlemesi (şu an yalnızca hedef kimliği görünüyor).
- Güncelleme sisteminin DB'li hali (sürüm kaydı, alpha/beta, admin panelinden yayınlama), DMCA talep
  kuyruğu ve gerçek yasal sayfa metinleri, blog editörü, feature flag'ler, grup DM'leri — Faz 7'nin kalanı.

## Doğrulanması ZORUNLU olanlar
1. `db.$count(table, filter)`'ın (`listRoles` içinde korelasyonlu alt sorgu olarak kullanıldı) seçilen
   `drizzle-orm` sürümünde var olması ve `schema.role.id`'ye dış sorgudan doğru bağlanması.
2. `roles`/`user_roles`/`audit_log`/`reports`/`user_sanctions` için `pnpm db:generate` çıktısı.
3. `sessionUserFromHeaders`'a eklenen ek sorgunun gerçek trafik altında ölçülmesi (ölçüm yok).
4. `FOUNDER_EMAIL` akışı: hesap oluştur → e-postayı doğrula → `/api/me/permissions` `canModerate: true`
   dönmeli, mega menüde "Yönetim > Moderasyon Paneli" görünmeli.
