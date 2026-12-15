CREATE TABLE "watch_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"host_id" text NOT NULL,
	"anime_id" integer NOT NULL,
	"episode_number" integer NOT NULL,
	"visibility" text DEFAULT 'link' NOT NULL,
	"password_hash" text,
	"max_members" integer DEFAULT 12 NOT NULL,
	"chat_enabled" boolean DEFAULT true NOT NULL,
	"is_playing" boolean DEFAULT false NOT NULL,
	"position_sec" integer DEFAULT 0 NOT NULL,
	"position_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "watch_room_members" (
	"room_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watch_room_members_room_id_user_id_pk" PRIMARY KEY("room_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "watch_room_messages" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
	"room_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "episode_heat" (
	"anime_id" integer NOT NULL,
	"episode_number" integer NOT NULL,
	"bucket" integer NOT NULL,
	"hits" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "episode_heat_anime_id_episode_number_bucket_pk" PRIMARY KEY("anime_id","episode_number","bucket")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "watch_rooms_code_idx" ON "watch_rooms" USING btree ("code");
--> statement-breakpoint
CREATE INDEX "watch_rooms_active_idx" ON "watch_rooms" USING btree ("active","anime_id");
--> statement-breakpoint
CREATE INDEX "watch_room_messages_room_idx" ON "watch_room_messages" USING btree ("room_id","id");
--> statement-breakpoint
ALTER TABLE "watch_rooms" ADD CONSTRAINT "watch_rooms_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "watch_rooms" ADD CONSTRAINT "watch_rooms_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "watch_room_members" ADD CONSTRAINT "watch_room_members_room_id_watch_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."watch_rooms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "watch_room_members" ADD CONSTRAINT "watch_room_members_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "watch_room_messages" ADD CONSTRAINT "watch_room_messages_room_id_watch_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."watch_rooms"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "watch_room_messages" ADD CONSTRAINT "watch_room_messages_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "episode_heat" ADD CONSTRAINT "episode_heat_anime_id_anime_id_fk" FOREIGN KEY ("anime_id") REFERENCES "public"."anime"("id") ON DELETE cascade ON UPDATE no action;
