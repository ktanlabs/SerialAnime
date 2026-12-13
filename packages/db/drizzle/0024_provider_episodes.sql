CREATE TABLE "provider_episodes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "provider_episodes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"anime_id" integer NOT NULL,
	"episode_number" integer NOT NULL,
	"matches" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resolved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_resolve_metrics" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "player_resolve_metrics_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"anime_id" integer,
	"episode_number" integer,
	"source" text NOT NULL,
	"outcome" text NOT NULL,
	"cache_layer" text,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"stages" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "provider_episodes" ADD CONSTRAINT "provider_episodes_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "provider_episodes_episode_idx" ON "provider_episodes" USING btree ("anime_id","episode_number");--> statement-breakpoint
CREATE INDEX "player_resolve_metrics_created_idx" ON "player_resolve_metrics" USING btree ("created_at");
