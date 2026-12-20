import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { netDeltas, type LedgerRow } from "@/lib/balance";
import { shiftMonth } from "@/lib/finance";
import { installmentDates, splitInstallments } from "@/lib/installments";
import { invoiceMonthFor } from "@/lib/invoice";
import { nextMonthly } from "@/lib/recurrence";
import { applyDeltas, day, id, money, month, moneyTransaction, UserError } from "./common";

const fields = {
  accountId: id,
  /** Destino; só em transferência. */
  transferAccountId: id.nullish(),
  categoryId: id.nullish(),
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"], { message: "Tipo inválido" }),
  amount: money,
  description: z.string().trim().min(1, "Informe a descrição").max(255, "Descrição muito longa"),
  date: day,
  notes: z.string().max(2000, "Observação muito longa").nullish(),
  isPaid: z.boolean().optional(),
  isIgnored: z.boolean().optional(),
  /** Só em cartão; sem informar, vale a fatura da data da compra. */
  invoiceMonth: month.nullish(),
  tagIds: z.array(id).max(20, "Máximo de 20 tags").optional(),
};

const createSchema = z.object({
  ...fields,
  /** Despesa/receita fixa: repete todo mês. */
  repeatMonthly: z.boolean().optional(),
  /** Se os próximos lançamentos fixos nascem pagos; padrão: igual a isPaid. */
  repeatCreatesPaid: z.boolean().optional(),
  installments: z
    .object({
      count: z.number().int("Parcelas inválidas").min(2, "Use pelo menos 2 parcelas").max(360, "Máximo de 360 parcelas"),
      period: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]).default("MONTHLY"),
      /** TOTAL divide o valor; EACH repete o valor em cada parcela. */
      amountMode: z.enum(["TOTAL", "EACH"]).default("TOTAL"),
    })
    .optional(),
});

const scope = z.enum(["ONE", "FORWARD", "ALL"]).default("ONE");
const updateSchema = z.object(fields).partial();
const ids = z.array(id).min(1, "Selecione ao menos um lançamento").max(500, "Selecione no máximo 500 lançamentos");

export type TransactionInput = z.input<typeof createSchema>;
export type TransactionUpdate = z.input<typeof updateSchema>;
export type InstallmentScope = z.input<typeof scope>;

type Tx = Prisma.TransactionClient;

async function ownedAccount(tx: Tx, userId: string, accountId: string, allowArchived: boolean) {
  const account = await tx.account.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new UserError("Conta não encontrada");
  if (account.archivedAt && !allowArchived) throw new UserError("Esta conta está arquivada");
  return account;
}

async function checkCategory(tx: Tx, userId: string, categoryId: string) {
  const found = await tx.category.findFirst({
    where: { id: categoryId, OR: [{ userId: null }, { userId }] },
    select: { archivedAt: true },
  });
  if (!found || found.archivedAt) throw new UserError("Categoria inválida");
}

async function checkTags(tx: Tx, userId: string, tagIds: string[]): Promise<string[]> {
  const unique = [...new Set(tagIds)];
  if ((await tx.tag.count({ where: { id: { in: unique }, userId } })) !== unique.length) throw new UserError("Tag inválida");
  return unique;
}

async function checkDestination(tx: Tx, userId: string, sourceId: string, sourceType: string, destinationId: string, keep: boolean) {
  if (sourceType === "CREDIT_CARD") throw new UserError("Cartão de crédito não faz transferência");
  if (destinationId === sourceId) throw new UserError("Escolha contas diferentes na transferência");
  const destination = await ownedAccount(tx, userId, destinationId, keep);
  if (destination.type === "CREDIT_CARD") throw new UserError("Para quitar o cartão, pague a fatura");
}

export async function createTransactions(userId: string, input: TransactionInput) {
  const data = createSchema.parse(input);
  if (data.installments && data.repeatMonthly) throw new UserError("Escolha parcelar ou repetir todo mês, não os dois");
  if (data.type === "TRANSFER" && (data.installments || data.repeatMonthly)) {
    throw new UserError("Transferência não pode ser parcelada nem fixa");
  }

  return moneyTransaction(userId, async (tx) => {
    const account = await ownedAccount(tx, userId, data.accountId, false);
    const isCard = account.type === "CREDIT_CARD";
    let destination: string | null = null;
    if (data.type === "TRANSFER") {
      if (!data.transferAccountId) throw new UserError("Informe a conta de destino");
      await checkDestination(tx, userId, account.id, account.type, data.transferAccountId, false);
      destination = data.transferAccountId;
    }
    const categoryId = data.categoryId ?? null;
    if (categoryId) await checkCategory(tx, userId, categoryId);
    const tagIds = await checkTags(tx, userId, data.tagIds ?? []);
    const paid = isCard || (data.isPaid ?? true);
    const invoiceMonth = isCard ? (data.invoiceMonth ?? invoiceMonthFor(data.date, account.closingDay, account.dueDay)) : null;

    let ruleId: string | null = null;
    if (data.repeatMonthly) {
      const rule = await tx.recurringRule.create({
        data: {
          accountId: account.id,
          categoryId,
          type: data.type,
          amount: data.amount,
          description: data.description,
          anchorDay: data.date.getUTCDate(),
          nextDate: nextMonthly(data.date, data.date.getUTCDate()),
          createsPaid: data.repeatCreatesPaid ?? data.isPaid ?? true,
          notes: data.notes || null,
          isIgnored: data.isIgnored ?? false,
          tagIds,
        },
      });
      ruleId = rule.id;
    }

    const plan = data.installments;
    const count = plan?.count ?? 1;
    let amounts = [data.amount];
    if (plan?.amountMode === "EACH") amounts = Array(count).fill(data.amount);
    else if (plan) {
      if (Math.round(data.amount * 100) < count) throw new UserError("Cada parcela precisa ter ao menos um centavo");
      amounts = splitInstallments(data.amount, count);
    }
    const dates = plan ? installmentDates(data.date, count, plan.period) : [data.date];
    const groupId = plan ? crypto.randomUUID() : null;

    const rows = dates.map((date, i) => {
      let fatura = invoiceMonth;
      if (isCard && i > 0) {
        fatura =
          plan?.period === "MONTHLY" ? shiftMonth(invoiceMonth!, i) : invoiceMonthFor(date, account.closingDay, account.dueDay);
      }
      return {
        accountId: account.id,
        transferAccountId: destination,
        categoryId,
        type: data.type,
        amount: amounts[i],
        description: data.description,
        date,
        notes: data.notes || null,
        // Só a primeira parcela pode nascer paga (no cartão, quem quita é a fatura).
        isPaid: isCard || (i === 0 && paid),
        isIgnored: data.isIgnored ?? false,
        invoiceMonth: fatura,
        installmentGroupId: groupId,
        installmentNumber: plan ? i + 1 : null,
        installmentTotal: plan ? count : null,
        recurringRuleId: ruleId,
      };
    });

    const created = await tx.transaction.createManyAndReturn({ data: rows, select: { id: true, installmentNumber: true } });
    created.sort((a, b) => (a.installmentNumber ?? 0) - (b.installmentNumber ?? 0));
    if (tagIds.length) {
      await tx.transactionTag.createMany({ data: created.flatMap((c) => tagIds.map((tagId) => ({ transactionId: c.id, tagId }))) });
    }
    await applyDeltas(tx, netDeltas([], rows.map((r) => ({ ...r, accountType: account.type }))));
    return { id: created[0].id, ids: created.map((c) => c.id) };
  });
}

const withType = { account: { select: { type: true, closingDay: true, dueDay: true } } } as const;
type Stored = Prisma.TransactionGetPayload<{ include: typeof withType }>;

function ledger(row: Stored): LedgerRow {
  return {
    accountId: row.accountId,
    accountType: row.account.type,
    transferAccountId: row.transferAccountId,
    type: row.type,
    amount: Number(row.amount),
    isPaid: row.isPaid,
  };
}

/** O lançamento e, conforme o alcance, as demais parcelas do grupo ou ocorrências da mesma fixa. */
async function targets(tx: Tx, userId: string, transactionId: string, reach: z.output<typeof scope>) {
  const main = await tx.transaction.findFirst({ where: { id: transactionId, account: { userId } }, include: withType });
  if (!main) throw new UserError("Transação não encontrada");
  if (reach === "ONE" || !(main.installmentGroupId || main.recurringRuleId)) return { main, rows: [main] };
  const forward = reach === "FORWARD";
  const rows = await tx.transaction.findMany({
    where: {
      account: { userId },
      ...(main.installmentGroupId
        ? {
            installmentGroupId: main.installmentGroupId,
            ...(forward ? { installmentNumber: { gte: main.installmentNumber ?? 1 } } : {}),
          }
        : { recurringRuleId: main.recurringRuleId, ...(forward ? { date: { gte: main.date } } : {}) }),
    },
    include: withType,
  });
  return { main, rows };
}

/**
 * Campos ausentes ficam como estão; null limpa. Com alcance FORWARD/ALL as demais parcelas (ou
 * ocorrências da fixa) recebem
 * conta, categoria, descrição, valor, observação, ignorar e tags (data, pago e fatura são de cada uma).
 * Em lançamento fixo, FORWARD/ALL também atualiza a repetição.
 */
export async function editTransaction(userId: string, transactionId: string, input: TransactionUpdate, reach?: InstallmentScope) {
  const data = updateSchema.parse(input);
  const range = scope.parse(reach);
  id.parse(transactionId);

  return moneyTransaction(userId, async (tx) => {
    const { main, rows } = await targets(tx, userId, transactionId, range);
    const type = data.type ?? main.type;
    if (type === "TRANSFER" && (main.installmentGroupId || main.recurringRuleId) && main.type !== "TRANSFER") {
      throw new UserError("Parcela ou lançamento fixo não vira transferência");
    }
    const accountId = data.accountId ?? main.accountId;
    const accountChanged = accountId !== main.accountId;
    const account = await ownedAccount(tx, userId, accountId, !accountChanged);

    let destination: string | null = null;
    if (type === "TRANSFER") {
      destination = data.transferAccountId === undefined ? main.transferAccountId : data.transferAccountId;
      if (destination) {
        await checkDestination(tx, userId, account.id, account.type, destination, destination === main.transferAccountId);
      } else if (main.type !== "TRANSFER" || main.transferAccountId) {
        throw new UserError("Informe a conta de destino");
      }
    }
    if (data.categoryId && data.categoryId !== main.categoryId) await checkCategory(tx, userId, data.categoryId);
    const tagIds = data.tagIds && (await checkTags(tx, userId, data.tagIds));

    const before: LedgerRow[] = [];
    const after: LedgerRow[] = [];
    for (const row of rows) {
      const isMain = row.id === main.id;
      const date = isMain && data.date ? data.date : row.date;
      const rowAccountId = data.accountId ?? row.accountId;
      const rowType = data.type ?? row.type;
      // Uma parcela pode ter sido movida sozinha para outra conta: vale a conta de cada uma.
      const rowAccount = data.accountId ? account : row.account;
      const isCard = rowAccount.type === "CREDIT_CARD";

      let invoiceMonth: string | null = null;
      if (isCard) {
        const moved = rowAccountId !== row.accountId || date.getTime() !== row.date.getTime();
        const computed = invoiceMonthFor(date, rowAccount.closingDay, rowAccount.dueDay);
        // null na edição: o usuário pediu "pela data".
        if (isMain && data.invoiceMonth !== undefined) invoiceMonth = data.invoiceMonth ?? computed;
        else invoiceMonth = moved ? computed : (row.invoiceMonth ?? computed);
      }
      const next = {
        accountId: rowAccountId,
        transferAccountId: rowType === "TRANSFER" ? destination : null,
        type: rowType,
        amount: data.amount ?? Number(row.amount),
        isPaid: isCard || (isMain && data.isPaid !== undefined ? data.isPaid : row.isPaid),
      };
      before.push(ledger(row));
      after.push({ ...next, accountType: rowAccount.type });

      await tx.transaction.update({
        where: { id: row.id },
        data: {
          ...next,
          date,
          invoiceMonth,
          categoryId: data.categoryId === undefined ? undefined : data.categoryId,
          description: data.description,
          notes: data.notes === undefined ? undefined : data.notes || null,
          isIgnored: data.isIgnored,
        },
      });
      if (tagIds) {
        await tx.transactionTag.deleteMany({ where: { transactionId: row.id } });
        if (tagIds.length) await tx.transactionTag.createMany({ data: tagIds.map((tagId) => ({ transactionId: row.id, tagId })) });
      }
    }
    if (range !== "ONE" && main.recurringRuleId) {
      await tx.recurringRule.updateMany({
        where: { id: main.recurringRuleId, account: { userId } },
        data: {
          accountId: data.accountId,
          type: data.type,
          amount: data.amount,
          description: data.description,
          categoryId: data.categoryId,
          notes: data.notes === undefined ? undefined : data.notes || null,
          isIgnored: data.isIgnored,
          tagIds,
        },
      });
    }
    await applyDeltas(tx, netDeltas(before, after));
    return { id: main.id, count: rows.length };
  });
}

async function remove(tx: Tx, rows: Stored[]) {
  await tx.transaction.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  await applyDeltas(tx, netDeltas(rows.map(ledger), []));
}

export async function removeTransactions(userId: string, transactionId: string, reach?: InstallmentScope) {
  const range = scope.parse(reach);
  id.parse(transactionId);
  return moneyTransaction(userId, async (tx) => {
    const { main, rows } = await targets(tx, userId, transactionId, range);
    await remove(tx, rows);
    // "Este e os próximos" ou "todos" numa fixa também encerra a repetição.
    if (range !== "ONE" && main.recurringRuleId) {
      await tx.recurringRule.deleteMany({ where: { id: main.recurringRuleId, account: { userId } } });
    }
    return { count: rows.length };
  });
}

async function selected(tx: Tx, userId: string, list: string[]) {
  return tx.transaction.findMany({ where: { id: { in: list }, account: { userId } }, include: withType });
}

export async function removeMany(userId: string, list: string[]) {
  const wanted = ids.parse(list);
  return moneyTransaction(userId, async (tx) => {
    const rows = await selected(tx, userId, wanted);
    if (!rows.length) throw new UserError("Transação não encontrada");
    await remove(tx, rows);
    return { count: rows.length };
  });
}

/** Lançamentos de cartão ficam de fora: são quitados pelo pagamento da fatura. */
export async function setPaid(userId: string, list: string[], isPaid: boolean) {
  const wanted = ids.parse(list);
  const paid = z.boolean().parse(isPaid);
  return moneyTransaction(userId, async (tx) => {
    const rows = await selected(tx, userId, wanted);
    if (!rows.length) throw new UserError("Transação não encontrada");
    const changing = rows.filter((r) => r.account.type !== "CREDIT_CARD" && r.isPaid !== paid);
    await tx.transaction.updateMany({ where: { id: { in: changing.map((r) => r.id) } }, data: { isPaid: paid } });
    await applyDeltas(
      tx,
      netDeltas(
        changing.map(ledger),
        changing.map((r) => ({ ...ledger(r), isPaid: paid })),
      ),
    );
    return { count: changing.length, skippedCard: rows.filter((r) => r.account.type === "CREDIT_CARD").length };
  });
}
