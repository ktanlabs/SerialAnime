# ADR 0011 — Aylık Wrapped ve MyAnimeList bağlama

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 6 (kalan yalnızca Faz 7'ye bırakılan güçlü davet kötüye kullanım koruması)

## Karar — Wrapped
- **Tembel hesaplama + önbellek:** Wrapped bir cron ile ÖNCEDEN hesaplanmıyor; kullanıcı sayfayı
  ilk açtığında hesaplanıp `wrapped_summaries`'e yazılıyor (benzersiz `userId+periodKey`), sonraki
  ziyaretler önbellekten okunuyor. Starter prompt "her ayın 1'inde cron" diyordu; bu BİLİNÇLİ bir
  sadeleştirme — gerçek bir cron eklemek (AniList senkronu gibi) Faz 6 sonrasına bırakıldı, çünkü
  tembel hesaplama aynı sonucu verir ve doğrulaması daha kolaydır.
- **Veri kaynağı:** `watch_progress` (bölüm bazlı tamamlanma), `xp_events`. Seri (streak),
  paylaşılan saf fonksiyonla (`longestConsecutiveRun`) hesaplanıyor — SQL'de değil, o yüzden testli.
  En çok izlenen tür için `unnest(anime.genres)` gerektiğinden bu tek sorgu HAM SQL (`db.execute`)
  ile yazıldı; Drizzle'ın zincirlenebilir sorgu oluşturucusu diziyi satıra açmayı doğal desteklemiyor.
- **Paylaşılabilir kart:** `next/og` `ImageResponse` ile 9:16 PNG, yalnızca HESAP SAHİBİ indirebilir
  (kimlik doğrulama zorunlu). Herkese açık profildeki Wrapped ise ayrı ve daha dar bir yüzey:
  yalnızca üç sayı (bölüm, saat, seri) satır içi gösteriliyor — tam kart görseli ya da ayrıntılı
  sayfa YOK. Bu, "herkese açık" anahtarının kapsamını kasıtlı olarak dar tuttu.

## Karar — MyAnimeList bağlama
- **PKCE "plain" yöntemi ve uç noktalar resmi MAL dokümanından ARAMA ARACIYLA DOĞRULANDI**
  (myanimelist.net/apiconfig/references/authorization). Bu, projedeki diğer "ağ erişimi yok,
  doğrulanamadı" notlarından farklı — gerçekten kontrol edilmiş bir kaynağa dayanıyor. Yine de
  MAL bunu haber vermeden değiştirebilir; dağıtımdan hemen önce aynı sayfa tekrar kontrol edilmeli.
- **Akış:** `/api/integrations/mal/start` → `code_verifier`/`state` kısa ömürlü, `httpOnly` çerezlerde
  → MAL'a yönlendirme → `/api/integrations/mal/callback` state'i doğrular, token'ı değiştirir,
  `/v2/users/@me`'den kullanıcı adını çeker, `mal_accounts`'a yazar.
- **Kapsam BİLİNÇLİ OLARAK DAR:** yalnızca BAĞLAMA. Liste içe aktarma / iki yönlü eşitleme
  (starter prompt'ta ayrıca istenen) bu turda YAPILMADI — token'lar saklanıyor ama hiçbir yerde
  kullanılmıyor henüz. Sonraki adım bunun üzerine kurulacak.
- **Token yenileme yazılmadı:** `refresh_token` saklanıyor ama otomatik yenileme akışı yok (erişim
  token'ı bir saat sonra geçersiz olur). İçe aktarma özelliği eklenirken birlikte yazılmalı.

## Doğrulanması ZORUNLU olanlar
1. `db.execute(sql\`...\`)`'ün seçilen `drizzle-orm`/Neon sürücüsünde `{ rows: [...] }` biçiminde
   sonuç döndürmesi (Wrapped'daki tür sorgusu buna dayanıyor).
2. `next/og` `ImageResponse`'un route handler'dan (metadata dosya kuralı DIŞINDA) doğrudan
   döndürülmesinin bu Next.js sürümünde çalışması; gerekirse `export const runtime = "edge"` eklenmeli.
3. MAL OAuth doğrulaması: dağıtımdan hemen önce myanimelist.net/apiconfig/references/authorization
   sayfası tekrar okunmalı (yukarıya bakınız).
