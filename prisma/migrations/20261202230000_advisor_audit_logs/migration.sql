-- Migration aditiva e idempotente: tabela presente no schema que nenhuma migration criava.

CREATE TABLE IF NOT EXISTS "advisor_audit_logs" (
    "id" TEXT NOT NULL,
    "advisor_id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "accessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "advisor_audit_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "advisor_audit_logs_advisor_id_client_id_idx" ON "advisor_audit_logs"("advisor_id", "client_id");

DO $$ BEGIN
  ALTER TABLE "advisor_audit_logs" ADD CONSTRAINT "advisor_audit_logs_client_id_fkey"
    FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- O app acessa o banco como dono das tabelas; RLS bloqueia o acesso pelas chaves públicas.
ALTER TABLE "advisor_audit_logs" ENABLE ROW LEVEL SECURITY;
