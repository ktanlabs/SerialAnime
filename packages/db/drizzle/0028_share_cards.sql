ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "anime_id" integer;
ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "anime_id" integer;
ALTER TABLE "conversation_members" ADD COLUMN IF NOT EXISTS "last_seen_at" timestamp with time zone;
ALTER TABLE "conversation_members" ADD COLUMN IF NOT EXISTS "typing_at" timestamp with time zone;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'posts_anime_id_anime_id_fk') THEN
    ALTER TABLE "posts" ADD CONSTRAINT "posts_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "anime"("id") ON DELETE SET NULL;
  END IF;
END$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'messages_anime_id_anime_id_fk') THEN
    ALTER TABLE "messages" ADD CONSTRAINT "messages_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "anime"("id") ON DELETE SET NULL;
  END IF;
END$$;