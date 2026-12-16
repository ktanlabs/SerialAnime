ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "deletion_requested_at" timestamp with time zone;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "favorite_anime_id" integer;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "body" text;
