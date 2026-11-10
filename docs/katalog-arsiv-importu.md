# Arşiv katalog içe aktarma

`SerialAnimeArsiv.db` içindeki **katalog künyesi** (başlık, tür, bölüm sayısı, sezon, puan) `anime` tablosuna alınır.
Video bağlantıları (`link`, `ta_*` tabloları) bu akışa girmez; `video_sources` ve lisans kuralları olduğu gibi durur.

## Kurallar
- AniList kimliği olmayan satır alınmaz (235). Eşleşme güveni düşük ("offline-partial") satır alınmaz (57). Aynı kimlik tekrarlanırsa en güvenilir satır kalır (9).
- Açık içerik (hentai/erotica) alınmaz (19). `borderline porn`/`nudity` etiketli kayıtlar `is_adult = true` ile gelir.
- `ON CONFLICT DO NOTHING`: AniList senkronuyla gelmiş gerçek veri asla ezilmez; tekrar çalıştırmak güvenlidir.
- Kapak/özet/stüdyo/popülerlik arşivden taşınmaz (site yalnızca AniList görsellerini kabul eder); `hydrate` bunları AniList'ten doldurur.
- Bilinmeyen `popularity`/`trending` 0 yazılır (NULL değil), çünkü ana sayfa rafları `ORDER BY popularity DESC` kullanır ve PostgreSQL'de NULL'lar önce gelir.

## Adımlar
1. Tohumu yeniden üretmek gerekirse: `node scripts/build-catalog-seed.mjs /yol/SerialAnimeArsiv.db` (Node 22+). Çıktı: `apps/web/data/catalog-seed.json` (~2,6 MB).
2. Dağıt. Yönetici hesabıyla (`catalog.edit`) oturum açıkken tarayıcı konsolundan:

```js
// 1) Künyeleri ekle — nextOffset null olana dek tekrarla (~12 tur)
let offset = 0;
while (offset !== null) {
  const r = await (await fetch("/api/admin/catalog-import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "import", offset }) })).json();
  console.log(r); offset = r.nextOffset;
}

// 2) AniList ile doldur — remaining 0 olana dek tekrarla (her tur ~45 sn, ~1000 kayıt; toplam ~6 tur)
let left = 1;
while (left > 0) {
  const r = await (await fetch("/api/admin/catalog-import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "hydrate" }) })).json();
  console.log(r); left = r.remaining; if (r.rateLimited) await new Promise((d) => setTimeout(d, 60_000));
}
```

Beklenen sonuç: ~5765 anime, bölüm sayıları ve künyeleriyle, kapak/özet/stüdyo AniList'ten.
