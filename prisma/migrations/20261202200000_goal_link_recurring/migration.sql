-- Migration aditiva e idempotente: meta vinculada a conta e lançamentos recorrentes.

ALTER TABLE "goals" ADD COLUMN IF NOT EXISTS "account_id" TEXT;
DO $$ BEGIN
  ALTER TABLE "goals" ADD CONSTRAINT "goals_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "recurring_rules" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "category_id" TEXT,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "description" TEXT NOT NULL,
    "anchor_day" INTEGER NOT NULL,
    "next_date" DATE NOT NULL,
    CONSTRAINT "recurring_rules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "recurring_rules_account_id_next_date_idx" ON "recurring_rules"("account_id", "next_date");
DO $$ BEGIN
  ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "recurring_rules" ADD CONSTRAINT "recurring_rules_category_id_fkey"
    FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
