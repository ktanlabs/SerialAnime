-- Arama indeksleri (pg_trgm). drizzle-kit uzantıları yönetmediği için elle yazılmış "custom" migration;
-- artık `pnpm db:migrate` ile otomatik uygulanır (eski sql/001_search.sql adımı kalktı).
-- Uzantı yetkisi yoksa tüm migration'ı düşürmesin diye hata yutulur: arama yine çalışır, yalnızca daha yavaş olur.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX IF NOT EXISTS anime_display_title_trgm ON anime USING gin (lower(display_title) gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS anime_title_romaji_trgm  ON anime USING gin (lower(title_romaji)  gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS anime_title_english_trgm ON anime USING gin (lower(title_english) gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS anime_title_native_trgm  ON anime USING gin (lower(title_native)  gin_trgm_ops);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Arama indeksleri atlandı: %', SQLERRM;
END $$;
