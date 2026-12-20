-- Migration aditiva: lançamentos favoritos e ordem das categorias por usuário.
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "is_favorite" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "category_order" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
