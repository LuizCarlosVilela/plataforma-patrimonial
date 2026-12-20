-- Aditiva e idempotente: conta de destino das transferências. Transferências antigas ficam sem
-- destino e continuam sem mexer no saldo.
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "transfer_account_id" TEXT;
CREATE INDEX IF NOT EXISTS "transactions_transfer_account_id_idx" ON "transactions"("transfer_account_id");
DO $$ BEGIN
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_transfer_account_id_fkey"
    FOREIGN KEY ("transfer_account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
