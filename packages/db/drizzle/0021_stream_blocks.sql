CREATE TABLE "stream_blocks" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "stream_blocks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"anime_id" integer NOT NULL,
	"episode_number" integer,
	"reason" text NOT NULL,
	"dmca_request_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stream_blocks" ADD CONSTRAINT "stream_blocks_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_blocks" ADD CONSTRAINT "stream_blocks_dmca_request_id_dmca_requests_id_fk" FOREIGN KEY ("dmca_request_id") REFERENCES "public"."dmca_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "stream_blocks_target_uq" ON "stream_blocks" USING btree ("anime_id",coalesce("episode_number", 0));