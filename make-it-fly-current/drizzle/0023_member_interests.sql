ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "interests" text[] NOT NULL DEFAULT '{}'::text[];
