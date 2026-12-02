-- Migration aditiva e idempotente: campos de cartão de crédito em accounts.
-- Não apaga nem altera dados existentes.

ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "credit_limit" DECIMAL(15,2);
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "closing_day" INTEGER;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "due_day" INTEGER;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "brand" TEXT;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "last_four_digits" TEXT;
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "payment_account_id" TEXT;

CREATE INDEX IF NOT EXISTS "accounts_payment_account_id_idx" ON "accounts"("payment_account_id");

DO $$ BEGIN
  ALTER TABLE "accounts" ADD CONSTRAINT "accounts_payment_account_id_fkey"
    FOREIGN KEY ("payment_account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
