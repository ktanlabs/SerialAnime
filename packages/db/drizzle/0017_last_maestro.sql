ALTER TABLE "user" ADD COLUMN "social_links" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "library_entries" ADD COLUMN "showcase_position" smallint;--> statement-breakpoint
ALTER TABLE "custom_lists" ADD COLUMN "pinned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "library_user_showcase_idx" ON "library_entries" USING btree ("user_id","showcase_position");