-- Arama indeksleri: sorgular ham sütun yerine `translate()` ile katlanmış İFADE üzerinde çalışıyor
-- (Türkçe harf farkı bu yüzden yok sayılıyor). 0001'deki indeksler ham sütun üzerindeydi, bu yüzden
-- planlayıcı onları kullanamıyordu: 8.359 satırda aynı sorgu 10,9 ms / 704 tampon yerine ifade
-- indeksiyle 0,08 ms / 15 tampon ölçüldü.
-- Uzantı yetkisi yoksa migration düşmesin: arama yine çalışır, yalnızca daha yavaş olur.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;

  DROP INDEX IF EXISTS anime_display_title_trgm;
  DROP INDEX IF EXISTS anime_title_romaji_trgm;
  DROP INDEX IF EXISTS anime_title_english_trgm;
  DROP INDEX IF EXISTS anime_title_native_trgm;

  CREATE INDEX IF NOT EXISTS anime_display_title_folded_trgm
    ON anime USING gin (translate(display_title, 'ÇĞİÖŞÜçğıöşüâîûÂÎÛ', 'CGIOSUcgiosuaiuAIU') gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS anime_title_romaji_folded_trgm
    ON anime USING gin (translate(title_romaji, 'ÇĞİÖŞÜçğıöşüâîûÂÎÛ', 'CGIOSUcgiosuaiuAIU') gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS anime_title_english_folded_trgm
    ON anime USING gin (translate(title_english, 'ÇĞİÖŞÜçğıöşüâîûÂÎÛ', 'CGIOSUcgiosuaiuAIU') gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS anime_title_native_folded_trgm
    ON anime USING gin (translate(title_native, 'ÇĞİÖŞÜçğıöşüâîûÂÎÛ', 'CGIOSUcgiosuaiuAIU') gin_trgm_ops);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Katlanmış arama indeksleri atlandı: %', SQLERRM;
END $$;
