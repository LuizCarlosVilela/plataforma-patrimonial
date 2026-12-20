-- Migration aditiva: observação, ignorar e tags nas fixas; saldo inicial de cartão vira lançamento
-- na fatura. Não apaga dados nem altera saldos.

ALTER TABLE "recurring_rules" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "recurring_rules" ADD COLUMN IF NOT EXISTS "is_ignored" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "recurring_rules" ADD COLUMN IF NOT EXISTS "tag_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Regras existentes herdam do primeiro lançamento (o que o usuário preencheu).
UPDATE "recurring_rules" r
SET "notes" = f."notes",
    "is_ignored" = f."is_ignored",
    "tag_ids" = ARRAY(SELECT tt."tag_id" FROM "transaction_tags" tt WHERE tt."transaction_id" = f."id")
FROM (
  SELECT DISTINCT ON ("recurring_rule_id") "id", "recurring_rule_id", "notes", "is_ignored"
  FROM "transactions"
  WHERE "recurring_rule_id" IS NOT NULL
  ORDER BY "recurring_rule_id", "date", "created_at"
) f
WHERE f."recurring_rule_id" = r."id";

-- Cartões cadastrados com "fatura em aberto": o valor entra na fatura que estava aberta no
-- cadastro. Só o que o saldo tem e nenhum lançamento ou pagamento explica, para não contar duas vezes.
INSERT INTO "transactions"
  ("id", "account_id", "type", "amount", "description", "date", "is_ignored", "invoice_month", "created_at", "updated_at")
SELECT
  'opening-' || c."id",
  c."id",
  'EXPENSE',
  LEAST(c."initial_balance", c."current_balance" - c."explained"),
  'Saldo inicial da fatura',
  c."day",
  true,
  to_char(
    date_trunc('month', c."day")
      + CASE
          WHEN c."closing_day" IS NULL THEN INTERVAL '0 month'
          ELSE make_interval(months =>
            (CASE WHEN EXTRACT(DAY FROM c."day") >= LEAST(
                c."closing_day",
                EXTRACT(DAY FROM date_trunc('month', c."day") + INTERVAL '1 month - 1 day'))
              THEN 1 ELSE 0 END)
            + (CASE WHEN c."due_day" <= c."closing_day" THEN 1 ELSE 0 END))
        END,
    'YYYY-MM'),
  c."created_at",
  CURRENT_TIMESTAMP
FROM (
  SELECT a.*,
    ((a."created_at" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Sao_Paulo')::date AS "day",
    COALESCE((SELECT SUM(CASE t."type" WHEN 'EXPENSE' THEN t."amount" WHEN 'INCOME' THEN -t."amount" ELSE 0 END)
              FROM "transactions" t WHERE t."account_id" = a."id"), 0)
    - COALESCE((SELECT SUM(p."amount") FROM "invoice_payments" p WHERE p."card_id" = a."id"), 0) AS "explained"
  FROM "accounts" a
  WHERE a."type" = 'CREDIT_CARD' AND a."initial_balance" > 0
) c
WHERE c."current_balance" - c."explained" > 0
ON CONFLICT ("id") DO NOTHING;
