CREATE TABLE "course_purchase" (
  "session_id" text PRIMARY KEY NOT NULL,
  "payment_intent_id" text NOT NULL UNIQUE,
  "course_slug" text NOT NULL,
  "product_id" text NOT NULL,
  "price_id" text NOT NULL,
  "amount" integer NOT NULL,
  "currency" text NOT NULL,
  "livemode" boolean NOT NULL,
  "email" text NOT NULL,
  "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "status" text NOT NULL,
  "recorded_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "pending_receipt_encrypted" text,
  "mail_accepted_at" timestamptz,
  CONSTRAINT "course_purchase_status_check" CHECK ("status" IN ('paid','refunded','disputed')),
  CONSTRAINT "course_purchase_amount_check" CHECK ("amount" > 0 AND "currency" = 'brl')
);
--> statement-breakpoint
CREATE INDEX "course_purchase_owner_idx" ON "course_purchase" ("course_slug", "livemode", "email", "status");
