ALTER TABLE "devices" ALTER COLUMN "signed_prekey_public" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ALTER COLUMN "signed_prekey_signature" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "devices" ALTER COLUMN "signed_prekey_id" DROP NOT NULL;
