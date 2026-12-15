CREATE TABLE "site_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
UPDATE "roles" SET "permissions" = ARRAY['analytics.view','reports.review','content.remove','community.moderate','users.warn','users.mute','users.ban','users.manage','roles.manage','blog.publish','catalog.edit','releases.publish','flags.edit','settings.manage','xp.configure','dmca.review','bugs.review'] WHERE "id" = 'kurucu' AND "is_system" = true;
--> statement-breakpoint
UPDATE "roles" SET "permissions" = ARRAY['reports.review','content.remove','community.moderate','users.warn','users.mute','users.ban','dmca.review','bugs.review','analytics.view'] WHERE "id" = 'moderator' AND "is_system" = true;
--> statement-breakpoint
UPDATE "roles" SET "permissions" = ARRAY['catalog.edit','community.moderate','analytics.view'] WHERE "id" = 'editor' AND "is_system" = true;
--> statement-breakpoint
UPDATE "roles" SET "permissions" = ARRAY['blog.publish','analytics.view'] WHERE "id" = 'blog_yazari' AND "is_system" = true;
