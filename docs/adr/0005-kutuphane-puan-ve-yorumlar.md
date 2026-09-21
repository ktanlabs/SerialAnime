# ADR 0005 — Kütüphane, puan ve yorumlar

- Durum: kabul edildi (uygulama doğrulanmadı; kontrol listesi zorunlu)
- Tarih: 2026-09-20
- Faz: 3

## Karar
- **Tek kayıt/çift:** `library_entries` (kullanıcı × anime): durum, ilerleme, puan, beğeni, kaydet. Durum boş olabilir
  (yalnızca beğeni/kaydet/puan da geçerli). Tamamen boşalan kayıt silinir.
- **Puan yarım adım tamsayısıdır** (`smallint` 1–10 = 0,5–5★): kayan nokta hatası yok, ortalama SQL'de toplam/adetten
  hesaplanır. Yarım puan mobilde "aynı yıldıza tekrar dokun" ile verilir (44 px hedefler bölünmez).
- **Tutarlılık kuralları sunucuda** (`normalizeLibraryProgress`): "Bitirdim" → tüm bölümler, "Planlıyorum" → 0,
  ilerleme → "İzliyorum", son bölümde "İzliyorum" → otomatik "Bitirdim". Arayüz iyimser günceller, sunucu cevabı esas alınır.
- **Yorumlar:** düz metin (React kaçışlar, ham HTML yok), en fazla 2000 karakter, en fazla 3 seviye (derin yanıtlar düzleştirilir),
  yumuşak silme (yanıtı olan silinmiş yorum yerinde "silindi" görünür; silinmiş yorumun metni/yazarı istemciye gönderilmez),
  spoiler işareti (varsayılan bulanık), DB tabanlı oran sınırı (60 sn'de 5, saatte 40).
- **18+ kuralı etkileşimde de geçerli:** 18+ bir animeye yetkisiz izleyici puan/yorum/kütüphane isteği atarsa cevap 404
  (varlığı sızdırılmaz). Kütüphane listesi de 18+ filtresinden geçer.
- **Kimlik doğrulama:** çerez tabanlı (Better Auth). Mutasyonlar JSON gövdeli `PUT/POST/DELETE`; çerezler SameSite=Lax olduğundan
  çapraz site istekleri oturumu taşımaz. Faz 8'de ek olarak `Origin` denetimi eklenecek.

## Açık / sonraki
- Yorum beğenisi/tepkisi, düzenleme, raporlama (Faz 4 ve 7); sayfalama (şu an son 400 yorum).
- Beğeni/kaydet/puan sayaçları şu an isteğe bağlı sorguyla hesaplanıyor; trafik artınca sütun sayaçlarına ya da önbelleğe taşınacak.
- Özel listeler, bölüm sayfaları, oynatıcı arayüzü ve izleme ilerlemesi Faz 3'ün kalanı.

## Doğrulanması ZORUNLU olanlar (ilk `pnpm install` sonrası)
1. `uuid().defaultRandom()`, `smallint`, kendine gönderme (`AnyPgColumn`) ve `count(*) filter (where …)` ifadelerinin
   seçilen drizzle sürümünde çalışması; `pnpm db:generate` çıktısının incelenmesi (uuid için `gen_random_uuid()` Neon'da hazır).
2. `onConflictDoUpdate` hedefi olarak `[userId, animeId]` bileşik benzersiz indeksi.
3. `count()` yardımcısı ve `sql<number>` ile dönen toplamların sayı olarak gelmesi (`::int` dönüşümü eklendi).
4. Yorum ağacı ve puan mantığı testlidir (103 test); uç noktalar ve arayüz Playwright ile doğrulanmalı (hazır değil).
