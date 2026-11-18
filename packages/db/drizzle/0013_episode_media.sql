CREATE TABLE "episode_media" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "episode_media_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"anime_id" integer NOT NULL,
	"episode" integer NOT NULL,
	"still_url" text,
	"title" text,
	"overview" text,
	"tmdb_id" integer,
	"season_number" integer,
	"language" text DEFAULT 'tr-TR' NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "episode_media" ADD CONSTRAINT "episode_media_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "episode_media_anime_episode_uq" ON "episode_media" USING btree ("anime_id","episode");--> statement-breakpoint
CREATE INDEX "episode_media_anime_idx" ON "episode_media" USING btree ("anime_id");