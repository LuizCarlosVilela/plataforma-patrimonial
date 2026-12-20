import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { netDeltas } from "@/lib/balance";
import { today } from "@/lib/finance";
import { invoiceMonthFor } from "@/lib/invoice";
import { getPrisma } from "@/lib/prisma";
import { decodeStatement, MAX_FILE_BYTES, parseStatement, StatementError, type StatementRow } from "@/lib/bank-file";
import { applyDeltas, id, moneyTransaction, UserError } from "./common";

export interface ImportInput {
  accountId: string;
  bytes: Uint8Array;
  /** Para extratos que trazem despesa como valor positivo (fatura de alguns cartões). */
  invert?: boolean;
}

export interface PreviewRow extends StatementRow {
  /** IMPORTED: já veio de um arquivo. SIMILAR: há lançamento, transferência ou pagamento de fatura igual. */
  status: "NEW" | "IMPORTED" | "SIMILAR";
}

function read({ bytes, invert }: ImportInput) {
  if (bytes.byteLength > MAX_FILE_BYTES) throw new UserError(`Arquivo muito grande (máximo ${MAX_FILE_BYTES / 1024} KB)`);
  try {
    return parseStatement(decodeStatement(bytes), { invert });
  } catch (error) {
    if (error instanceof StatementError) throw new UserError(error.message);
    throw error;
  }
}

/** A coluna é única no banco inteiro: o prefixo da conta mantém o mesmo extrato independente por conta. */
const externalId = (accountId: string, key: string) => `${accountId}:${createHash("sha256").update(key).digest("hex")}`;

const signature = (date: string, type: string, amount: number) => `${date}|${type}|${Math.round(amount * 100)}`;

async function classify(db: Prisma.TransactionClient, userId: string, accountId: string, rows: StatementRow[]) {
  id.parse(accountId);
  const account = await db.account.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new UserError("Conta não encontrada");
  if (account.archivedAt) throw new UserError("Esta conta está arquivada");

  const dates = rows.map((r) => r.date).sort();
  const range = { gte: new Date(`${dates[0]}T00:00:00Z`), lte: new Date(`${dates[dates.length - 1]}T00:00:00Z`) };
  const [imported, nearby, payments] = await Promise.all([
    db.transaction.findMany({
      where: { externalId: { in: rows.map((r) => externalId(account.id, r.key)) } },
      select: { externalId: true },
    }),
    db.transaction.findMany({
      where: { OR: [{ accountId: account.id }, { transferAccountId: account.id }], date: range },
      select: { accountId: true, date: true, type: true, amount: true, externalId: true },
    }),
    // O débito do pagamento de fatura também vem no extrato do banco.
    db.invoicePayment.findMany({ where: { accountId: account.id, paidAt: range }, select: { paidAt: true, amount: true } }),
  ]);
  const known = new Set(imported.map((t) => t.externalId));
  const existing = [
    ...nearby
      .filter((t) => !t.externalId || !known.has(t.externalId))
      .map((t) => ({
        date: t.date,
        amount: t.amount,
        type: t.type !== "TRANSFER" ? t.type : t.accountId === account.id ? "EXPENSE" : "INCOME",
      })),
    ...payments.map((p) => ({ date: p.paidAt, amount: p.amount, type: "EXPENSE" })),
  ];
  // Cada lançamento existente só "explica" uma linha do arquivo.
  const similar = new Map<string, number>();
  for (const t of existing) {
    const key = signature(t.date.toISOString().slice(0, 10), t.type, Number(t.amount));
    similar.set(key, (similar.get(key) ?? 0) + 1);
  }
  const preview = rows.map((row): PreviewRow => {
    if (known.has(externalId(account.id, row.key))) return { ...row, status: "IMPORTED" };
    const key = signature(row.date, row.type, row.amount);
    const left = similar.get(key) ?? 0;
    if (!left) return { ...row, status: "NEW" };
    similar.set(key, left - 1);
    return { ...row, status: "SIMILAR" };
  });
  return { account, preview };
}

/** Lê o arquivo e marca o que já existe; não grava nada. */
export async function previewImport(userId: string, input: ImportInput) {
  const { format, rows, invalid } = read(input);
  const { account, preview } = await classify(getPrisma(), userId, input.accountId, rows);
  return { format, invalid, rows: preview, isCard: account.type === "CREDIT_CARD" };
}

/**
 * Grava as linhas escolhidas (posições na prévia). O arquivo é lido de novo aqui: valores nunca vêm do navegador.
 * O que já foi importado nesta conta é ignorado.
 */
export async function confirmImport(userId: string, input: ImportInput, picked: number[]) {
  const { rows } = read(input);
  const wanted = new Set(picked);
  return moneyTransaction(userId, async (tx) => {
    const { account, preview } = await classify(tx, userId, input.accountId, rows);
    const chosen = preview.filter((r, i) => wanted.has(i) && r.status !== "IMPORTED");
    const isCard = account.type === "CREDIT_CARD";
    const now = today();
    const data = chosen.map((r) => {
      const date = new Date(`${r.date}T00:00:00Z`);
      return {
        accountId: account.id,
        type: r.type,
        amount: r.amount,
        description: r.description,
        date,
        // Data futura em conta comum ainda não mexe no saldo.
        isPaid: isCard || date <= now,
        invoiceMonth: isCard ? invoiceMonthFor(date, account.closingDay, account.dueDay) : null,
        externalId: externalId(account.id, r.key),
      };
    });
    const created = await tx.transaction.createManyAndReturn({
      data,
      skipDuplicates: true,
      select: { type: true, amount: true, isPaid: true },
    });
    await applyDeltas(
      tx,
      netDeltas(
        [],
        created.map((t) => ({
          accountId: account.id,
          accountType: account.type,
          transferAccountId: null,
          type: t.type,
          amount: Number(t.amount),
          isPaid: t.isPaid,
        })),
      ),
    );
    return { count: created.length, skipped: rows.length - created.length };
  });
}
