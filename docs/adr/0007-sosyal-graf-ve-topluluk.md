# ADR 0007 — Sosyal graf, gizli hesaplar ve topluluk akışı

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 4

## Karar
- **Tek karar noktası `packages/shared/src/social.ts`**: `canViewProfilePosts`, `planFollowAction`,
  `canSendDirectMessage` (Faz 5 için hazır), `extractMentions`. API rotaları ve sayfalar bu fonksiyonlardan
  geçmeden erişim kararı vermez.
- **Takip modeli:** `follows` (onaylı) + `follow_requests` (gizli hesaba bekleyen istek). Herkese açık hesapta
  takip anında `follows`'a yazılır; gizli hesapta önce istek oluşur, hedef onaylayınca istek silinip `follows`'a
  taşınır. **Gizli hesabı kapatmak bekleyen tüm istekleri otomatik onaylar** — aksi halde sahipsiz istek kalırdı.
- **İlişki her zaman TAZE okunur** (`getViewerRelation`), oturum çerezindeki `isPrivate`/takip bilgisine
  GÜVENİLMEZ: çerez kısa süre önbelleklenebilir ve bu, başka bir kullanıcının gizlilik kararı için güvenilir kaynak değildir.
- **Engelleme** her iki yönü de kapatır (`canViewProfilePosts`, feed sorgusu) ve mevcut takip/istek kayıtlarını temizler.
- **Topluluk gönderileri (Faz 4 kapsamı):** düz metin (≤ 500 karakter), yanıt (tek seviye, iç içe değil — X/Threads'te
  de yanıtlar ayrı gönderi gibi ele alınır), yeniden paylaşım (boost; alıntı Faz 5), beğeni, kaydet, bahsetme bildirimi.
  Medya, anket ve anime/liste kartı önizlemesi **Faz 5**.
- **Akış:** `Takip Ettiklerin` (kronolojik, kendi + takip edilenler), `Sana Özel` (son 3 günün beğeni sayısına göre —
  dürüstçe basit; gerçek kişiselleştirme sonraki fazda). Her iki sekme de karşılıklı engeli filtreler.
- **Bildirimler:** `follow`, `follow_request`, `follow_accept`, `like`, `reply`, `repost`, `mention`, `system`.
  `like`/`follow`/`repost` aynı hedefte 24 saat içinde birikir ("Ahmet ve 5 kişi daha beğendi"); yanıt ve bahsetme
  asla birleşmez (her birinin içeriği farklı). Kendine bildirim üretilmez. Gerçek zamanlı itme yok — Faz 5'te
  Cloudflare Durable Objects ile; şimdilik `/bildirimler` sayfası açılınca ve AppShell 60 saniyede bir yoklar.
- **Oran sınırı** (gönderi: 60 sn'de 5, saatte 60) veritabanı sorgusuyla; Faz 1 sonu Redis'e taşınacak.

## Sonraki
- DM (Modül 7, Faz 5): `canSendDirectMessage` zaten hazır, uygulaması yok.
- Gruplar, anket, medya, alıntılı paylaşım, gönderi düzenleme, gönderi raporlama (Faz 7 moderasyon).
- Gerçek zamanlı bildirim itme ve çevrimiçi göstergesi (Modül 8, Faz 5).
- "Sana Özel" kişiselleştirmesi (ilgi alanına göre, Faz 6+).

## Doğrulanması ZORUNLU olanlar
1. `follows`/`follow_requests`/`blocks`/`mutes` bileşik `primaryKey` ve `posts_author_repost_uq` benzersiz indeksinin
   (NULL `repostOfId` satırlarının birbiriyle çakışmaması gerektiği varsayımıyla) seçilen Postgres/Drizzle sürümünde
   beklendiği gibi çalışması.
2. `sql\`... not in \${subquery}\`` ve alt sorgu içeren `orderBy` ifadelerinin (`listFeed`) `pnpm db:generate` çıktısında
   doğru SQL'e dönüşmesi; performans için Faz 8'de `EXPLAIN` ile gözden geçirilmeli (özellikle "Sana Özel" sıralaması).
3. `better-auth`'un `additionalFields`'e eklenen `isPrivate`/`bio` alanlarını `authClient.useSession()` üzerinden
   döndürmesi (ADR 0003'teki genel doğrulama listesiyle birlikte).
