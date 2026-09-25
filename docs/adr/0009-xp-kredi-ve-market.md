# ADR 0009 — XP/Kredi ekonomisi, görevler ve market

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 6 (kısmi — rozetler, aylık Wrapped, MAL bağlama, davet sistemi henüz yok)

## Karar
- **İki ayrı append-only defter:** `xp_events` (yalnızca seviye, harcanmaz) ve `credit_ledger`
  (markette harcanır; pozitif = kazanç, negatif = harcama). Bakiye SORGUYLA hesaplanır, sayaç
  sütunu yok — defter tek doğruluk kaynağı, hesap makinesi hatası birikmez.
- **Idempotency her yerde zorunlu.** İki farklı kalıp:
  - `awardDailyCappedXp`: her gün YENİDEN kazanılabilen olaylar (gönderi, yorum) — anahtar gün
    bazlı, günlük sayı sınırı sorguyla kontrol edilir.
  - `awardOncePerItemDailyCapped`: **belirli bir öğe için ömür boyu YALNIZCA BİR KEZ** ödül veren
    olaylar (bölüm izleme) — anahtar öğeye özgü ve KALICI (gün içermez), üstüne bir de günde kaç
    FARKLI öğenin ödül alabileceği ayrıca sınırlanır. Bu ayrım kritik: bölüm izleme ödülü gün bazlı
    anahtarla yapılsaydı, aynı bölümü farklı günlerde tekrar izlemek her seferinde XP verirdi
    (ilk taslakta bu hata yakalanıp düzeltildi).
- **Görev tanımları kod içinde sabit** (`QUEST_DEFINITIONS`), yalnızca İLERLEME veritabanında
  (`user_quests`, anahtar: kullanıcı+görev+dönem). Ham olaylar `quest_event_log`'a kalıcı bir
  idempotency anahtarıyla yazılır — bu da rewatch/tekrar puanlama gibi durumların görev
  ilerlemesini bozmamasını sağlar. **Ödül, görev tamamlanır tamamlanmaz OTOMATİK verilir** (ayrı
  bir "talep et" adımı yok); `claimedAt` yalnızca denetim kaydı için tutulur.
- **Market kataloğu da kod içinde sabit** (`MARKET_ITEMS`). Satın alma tek bir veritabanı
  transaction'ında: bakiye kontrolü ve kayıt aynı anda, yarış koşulunda çifte harcama olmaz
  (`purchaseMarketItem`). "Sahip olmak" (`purchases`) ile "kuşanmak" (`equipped_items`) ayrı
  kavramlar — bir öğe türünden aynı anda yalnızca biri kuşanılabilir.
- **Görsel karşılık:** kuşanılan profil gradyanı `/u/[username]` sayfasında banner olarak
  gösteriliyor; böylece market alışverişinin somut bir sonucu var (avatar çerçevesi/isim efekti
  görselleştirmesi profil tasarımı netleşince eklenecek).

## Sonraki (Faz 6'nın kalanı)
- Rozetler (`badges`/`user_badges`) — koşul motoru henüz yazılmadı, şema hazır.
- Arkadaş davet sistemi (davet kodu, davet eden/edilen ödülü, kötüye kullanım kontrolü).
- Aylık Wrapped (izlenen bölüm/saat özeti, paylaşılabilir kart).
- Ayarlar'ın kalanı: oynatıcı tercihleri (otomatik intro atlama, otomatik sonraki bölüm), MyAnimeList bağlama.
- Avatar çerçevesi ve isim efektinin gerçek görsel uygulaması (şu an yalnızca "kuşanıldı" durumu var,
  profildeki kullanıcı adının/avatarın etrafında henüz görsel olarak işlenmiyor).

## Doğrulanması ZORUNLU olanlar
1. `xp_events`/`credit_ledger`/`quest_event_log` üzerindeki `idempotencyKey` benzersiz kısıtının ve
   `onConflictDoNothing()` ile birlikte çalışmasının seçilen Drizzle sürümünde beklendiği gibi olması.
2. `db.transaction` içinde okuma+yazmanın (`purchaseMarketItem`) Neon'un serverless sürücüsüyle
   gerçek bir transaction olarak yürütülmesi (bağlantı havuzu/serverless ortamda transaction desteği
   ADR 0001'de seçilen `neon-serverless` sürücüsünde doğrulanmalı).
3. `awardOncePerItemDailyCapped`'teki "önce varlık kontrolü, sonra gün sayısı kontrolü, sonra ekleme"
   akışının üç adımı arasında küçük bir yarış penceresi vardır (yorumda belirtildi) — yüksek
   eşzamanlılıkta günlük sınırın bir kayıt kadar aşılması kabul edilebilir kabul edildi; parasal
   olmayan bir XP olayı için bu risk bilinçli olarak alındı.
