ALTER TABLE "user_badges" ADD COLUMN "showcase_position" smallint;--> statement-breakpoint
CREATE INDEX "user_badges_showcase_idx" ON "user_badges" USING btree ("user_id","showcase_position");