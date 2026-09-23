# ADR 0006 — Özel listeler, bölüm sayfaları ve oynatıcı arayüzü

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 3

## Karar
- **Özel listeler:** `custom_lists` + `custom_list_items` (0'dan başlayan `position`). Ekleme/kaldırma/yeniden
  sıralama sunucuda doğrulanır: sıralama isteği mevcut öğelerin TAM bir permütasyonu olmalı (`validateReorder`),
  aksi halde eşzamanlı düzenlemede öğe kaybolurdu. Yeniden sıralama, izleyiciye GÖRÜNMEYEN 18+ öğeleri (görünürlerin
  ardına, göreli sırayla) korur — gizli öğe asla silinmez.
- **Görünürlük:** `private`/`public`. Herkese açık liste de 18+ filtresinden geçer. Kullanıcı içeriği moderasyon
  (Faz 7) gelene kadar `noindex`. Var olmayan liste ile başkasının özel listesi AYNI 404 cevabını verir (varlık sızmaz).
- **Yeniden sıralama arayüzü sürükleme değil, yukarı/aşağı düğmeleri:** dokunmatik ve ekran okuyucu için daha
  güvenilir; sürükle-bırak Faz 8'de masaüstü için eklenebilir.
- **Bölüm sayfaları:** `/anime/[slug]/bolum/[n]`. Bölüm numarası `listEpisodeNumbers` ile doğrulanır (toplam
  biliniyorsa 1…toplam; yayındaysa sıradaki bölümden bir öncesine kadar); aralık dışı 404. Bölüm başına ayrı
  yorum akışı zaten çalışan `/api/comments`'i `episode` parametresiyle kullanır.
- **Oynatıcı ve kaynak arayüzü (`lib/player/types.ts`, `lib/player/registry.ts`):** `PlayerAdapter` ve
  `VideoProvider` sözleşmeleri yazıldı. **Sağlayıcı listesi bilerek BOŞ** — video kaynağı kararı site tamamlandıktan
  sonra ayrıca konuşulacak (starter prompt Bölüm 15). `resolveEpisode` her zaman `null` döner; bölüm sayfası bunun
  için dürüst bir "Bu bölüm henüz sitemizde yok" durumu gösterir, sahte ya da harici bir oynatıcıya yönlendirme YAPMAZ.
  Her `ResolvedEpisode`, boş olamayan bir `license.holder`/`license.proof` taşımak zorunda; `resolveEpisode` bunu
  zorlar. İzleme ilerlemesi (`/api/progress`) oynatıcıdan bağımsız olarak hazır: bölüm %80'e ulaşınca kütüphanedeki
  izlenen bölüm sayısı sunucuda güncellenir (istemcinin "tamamlandı" iddiasına güvenilmez).

## Sonraki
- Bu listeye arayarak anime ekleme (şu an yalnızca anime sayfasındaki "Listeye ekle" düğmesiyle).
- Sürükle-bırak sıralama (masaüstü), liste paylaşım kartı (OG görseli).
- Video sağlayıcı kararı (Faz 9) verilince `PROVIDERS` dizisine eklenecek; `EpisodePlayer` gerçek `PlayerAdapter`
  ile değişecek (oynat/durdur/sar, birlikte izleme senkronu Modül 13 bunun üzerine kurulacak).

## Doğrulanması ZORUNLU olanlar
1. `onConflictDoNothing({ target: [...] })` ve bileşik `primaryKey` (`watch_progress`) seçilen drizzle sürümünde.
2. `db.transaction` imzası (reorder ve `removeListItem`'daki ham `sql` ile pozisyon sıkıştırma).
3. Next 16'da iç içe dinamik segment `app/anime/[slug]/bolum/[n]` derlenmesi.
