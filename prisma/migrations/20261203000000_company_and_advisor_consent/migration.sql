-- Somente colunas novas: nenhum dado existente é alterado ou apagado.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "company_name" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "cnpj" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "advisor_consent_at" TIMESTAMP(3);
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "is_business" BOOLEAN NOT NULL DEFAULT false;
