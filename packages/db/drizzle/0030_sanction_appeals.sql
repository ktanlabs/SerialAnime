ALTER TABLE "user_sanctions" ADD COLUMN IF NOT EXISTS "appeal_status" text;
ALTER TABLE "user_sanctions" ADD COLUMN IF NOT EXISTS "appeal_message" text;
ALTER TABLE "user_sanctions" ADD COLUMN IF NOT EXISTS "appeal_submitted_at" timestamp with time zone;
ALTER TABLE "user_sanctions" ADD COLUMN IF NOT EXISTS "appeal_reviewed_at" timestamp with time zone;
ALTER TABLE "user_sanctions" ADD COLUMN IF NOT EXISTS "appeal_reviewed_by" text REFERENCES "user"("id") ON DELETE SET NULL;
ALTER TABLE "user_sanctions" ADD COLUMN IF NOT EXISTS "appeal_review_note" text;
