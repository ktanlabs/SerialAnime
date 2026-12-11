CREATE TABLE "anime_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"anime_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"score" smallint NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "anime_reviews" ADD CONSTRAINT "anime_reviews_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anime_reviews" ADD CONSTRAINT "anime_reviews_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "anime_reviews_user_idx" ON "anime_reviews" USING btree ("anime_id","user_id");--> statement-breakpoint
CREATE INDEX "anime_reviews_anime_idx" ON "anime_reviews" USING btree ("anime_id","updated_at");