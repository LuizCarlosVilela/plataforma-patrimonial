-- Migration aditiva e idempotente: pago/pendente, parcelas, fatura, orçamento, tags,
-- tipo de categoria e arquivamento. Não apaga dados: lançamentos existentes ficam
-- pagos e não ignorados; categorias dos usuários ficam sem tipo (valem para os dois).

DO $$ BEGIN
  CREATE TYPE "CategoryKind" AS ENUM ('INCOME', 'EXPENSE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);

ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "kind" "CategoryKind";
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);

ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "is_paid" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "is_ignored" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "installment_group_id" TEXT;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "installment_number" INTEGER;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "installment_total" INTEGER;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "invoice_month" TEXT;
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "recurring_rule_id" TEXT;

ALTER TABLE "recurring_rules" ADD COLUMN IF NOT EXISTS "creates_paid" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "transactions_account_id_invoice_month_idx" ON "transactions"("account_id", "invoice_month");
CREATE INDEX IF NOT EXISTS "transactions_installment_group_id_idx" ON "transactions"("installment_group_id");
CREATE INDEX IF NOT EXISTS "transactions_recurring_rule_id_idx" ON "transactions"("recurring_rule_id");

DO $$ BEGIN
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_recurring_rule_id_fkey"
    FOREIGN KEY ("recurring_rule_id") REFERENCES "recurring_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "budgets" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_user_id_month_category_id_key" ON "budgets"("user_id", "month", "category_id");
CREATE INDEX IF NOT EXISTS "budgets_category_id_idx" ON "budgets"("category_id");

CREATE TABLE IF NOT EXISTS "tags" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "tags_user_id_name_key" ON "tags"("user_id", "name");

CREATE TABLE IF NOT EXISTS "transaction_tags" (
    "transaction_id" TEXT NOT NULL,
    "tag_id" TEXT NOT NULL,
    CONSTRAINT "transaction_tags_pkey" PRIMARY KEY ("transaction_id", "tag_id")
);
CREATE INDEX IF NOT EXISTS "transaction_tags_tag_id_idx" ON "transaction_tags"("tag_id");

CREATE TABLE IF NOT EXISTS "invoice_payments" (
    "id" TEXT NOT NULL,
    "card_id" TEXT NOT NULL,
    "account_id" TEXT,
    "month" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "paid_at" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "invoice_payments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "invoice_payments_card_id_month_idx" ON "invoice_payments"("card_id", "month");
CREATE INDEX IF NOT EXISTS "invoice_payments_account_id_paid_at_idx" ON "invoice_payments"("account_id", "paid_at");

DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "budgets" ADD CONSTRAINT "budgets_category_id_fkey"
    FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "transaction_tags" ADD CONSTRAINT "transaction_tags_transaction_id_fkey"
    FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "transaction_tags" ADD CONSTRAINT "transaction_tags_tag_id_fkey"
    FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "invoice_payments" ADD CONSTRAINT "invoice_payments_card_id_fkey"
    FOREIGN KEY ("card_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "invoice_payments" ADD CONSTRAINT "invoice_payments_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- O app acessa o banco como dono das tabelas; RLS bloqueia o acesso pelas chaves públicas.
ALTER TABLE "budgets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transaction_tags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoice_payments" ENABLE ROW LEVEL SECURITY;

-- Tipo das categorias padrão. "Investimentos" e "Outros" continuam valendo para os dois.
UPDATE "categories" SET "kind" = 'INCOME' WHERE "user_id" IS NULL AND "kind" IS NULL AND "id" = 'cat-renda';
UPDATE "categories" SET "kind" = 'EXPENSE' WHERE "user_id" IS NULL AND "kind" IS NULL AND "id" IN (
  'cat-alimentacao','cat-moradia','cat-transporte','cat-saude','cat-lazer','cat-educacao',
  'cat-aposentadoria','cat-dividas','cat-delivery','cat-restaurantes','cat-supermercado',
  'cat-previdencia','cat-cursos','cat-material','cat-combustivel','cat-multas'
);
