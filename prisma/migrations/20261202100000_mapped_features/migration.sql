-- Migration aditiva e idempotente: banco da conta, perfil, bens e dívidas, planejamento
-- e árvore padrão de categorias. Não apaga nem altera dados existentes.

ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "bank_name" TEXT;

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "cpf" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "birth_date" DATE;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "occupation" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "marital_status" TEXT;

DO $$ BEGIN
  CREATE TYPE "PatrimonyKind" AS ENUM ('ASSET', 'DEBT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "patrimony_items" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" "PatrimonyKind" NOT NULL,
    "name" TEXT NOT NULL,
    "value" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "patrimony_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "patrimony_items_user_id_idx" ON "patrimony_items"("user_id");

CREATE TABLE IF NOT EXISTS "monthly_plans" (
    "user_id" TEXT NOT NULL,
    "income_target" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "expense_target" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "investment_target" DECIMAL(15,2) NOT NULL DEFAULT 0,
    CONSTRAINT "monthly_plans_pkey" PRIMARY KEY ("user_id")
);

DO $$ BEGIN
  ALTER TABLE "patrimony_items" ADD CONSTRAINT "patrimony_items_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "monthly_plans" ADD CONSTRAINT "monthly_plans_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

INSERT INTO "categories" ("id","name","icon","color","parent_id","updated_at") VALUES
  ('cat-alimentacao','Alimentação','Utensils','#F97316',NULL,CURRENT_TIMESTAMP),
  ('cat-moradia','Moradia','Home','#3B82F6',NULL,CURRENT_TIMESTAMP),
  ('cat-transporte','Transporte','Car','#EAB308',NULL,CURRENT_TIMESTAMP),
  ('cat-saude','Saúde','HeartPulse','#EF4444',NULL,CURRENT_TIMESTAMP),
  ('cat-lazer','Lazer & Cultura','Gamepad2','#8B5CF6',NULL,CURRENT_TIMESTAMP),
  ('cat-renda','Salário & Renda','Wallet','#10B981',NULL,CURRENT_TIMESTAMP),
  ('cat-investimentos','Investimentos','TrendingUp','#06B6D4',NULL,CURRENT_TIMESTAMP),
  ('cat-educacao','Educação','GraduationCap','#0EA5E9',NULL,CURRENT_TIMESTAMP),
  ('cat-aposentadoria','Aposentadoria','PiggyBank','#14B8A6',NULL,CURRENT_TIMESTAMP),
  ('cat-dividas','Dívidas','Receipt','#F43F5E',NULL,CURRENT_TIMESTAMP),
  ('cat-outros','Outros','Tag','#94A3B8',NULL,CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "categories" ("id","name","color","parent_id","updated_at") VALUES
  ('cat-delivery','Delivery','#F97316','cat-alimentacao',CURRENT_TIMESTAMP),
  ('cat-restaurantes','Restaurantes','#F97316','cat-alimentacao',CURRENT_TIMESTAMP),
  ('cat-supermercado','Supermercado','#F97316','cat-alimentacao',CURRENT_TIMESTAMP),
  ('cat-previdencia','Previdência Privada','#14B8A6','cat-aposentadoria',CURRENT_TIMESTAMP),
  ('cat-cursos','Cursos','#0EA5E9','cat-educacao',CURRENT_TIMESTAMP),
  ('cat-material','Material Escolar','#0EA5E9','cat-educacao',CURRENT_TIMESTAMP),
  ('cat-combustivel','Combustível','#EAB308','cat-transporte',CURRENT_TIMESTAMP),
  ('cat-multas','Multas e IPVA','#EAB308','cat-transporte',CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
