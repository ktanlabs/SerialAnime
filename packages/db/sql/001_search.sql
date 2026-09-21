-- Arama indeksleri (Modül 2 / Arama). drizzle-kit uzantıları yönetmediği için elle, bir kez çalıştırılır:
--   Neon SQL editöründe ya da:  psql "$DATABASE_URL" -f packages/db/sql/001_search.sql
-- `anime` tablosu migration ile oluşturulduktan SONRA çalıştır.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS anime_display_title_trgm ON anime USING gin (lower(display_title) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS anime_title_romaji_trgm  ON anime USING gin (lower(title_romaji)  gin_trgm_ops);
CREATE INDEX IF NOT EXISTS anime_title_english_trgm ON anime USING gin (lower(title_english) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS anime_title_native_trgm  ON anime USING gin (lower(title_native)  gin_trgm_ops);
