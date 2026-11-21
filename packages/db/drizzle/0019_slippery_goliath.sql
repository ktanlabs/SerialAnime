ALTER TABLE "user" ADD COLUMN "preferred_genres" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "genre_preferences_at" timestamp with time zone;