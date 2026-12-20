import type { Account, Prisma } from "@prisma/client";
import { z } from "zod";
import { today } from "@/lib/finance";
import { invoiceMonthFor, spreadAdjustment, summarizeInvoices } from "@/lib/invoice";
import { getPrisma } from "@/lib/prisma";
import { applyDeltas, id, moneyTransaction, UserError } from "./common";

const day = z
  .number({ message: "Dia inválido" })
  .int("Dia inválido")
  .min(1, "O dia deve estar entre 1 e 31")
  .max(31, "O dia deve estar entre 1 e 31");

const accountSchema = z
  .object({
    name: z.string().trim().min(1, "Informe o nome da conta").max(100, "Nome muito longo"),
    type: z.enum(["CHECKING", "SAVINGS", "CREDIT_CARD", "INVESTMENT", "CASH", "OTHER"], {
      message: "Tipo de conta inválido",
    }),
    balance: z.number({ message: "Saldo inválido" }).finite("Saldo inválido"),
    creditLimit: z.number({ message: "Limite inválido" }).min(0, "Limite inválido").optional(),
    closingDay: day.optional(),
    dueDay: day.optional(),
    brand: z.string().max(30).optional(),
    bankName: z.string().trim().max(60, "Nome do banco muito longo").optional(),
    lastFourDigits: z
      .string()
      .regex(/^\d{4}$/, "Informe os 4 últimos dígitos do cartão")
      .optional(),
    paymentAccountId: z.string().min(1).optional(),
    isBusiness: z.boolean().optional(),
    /** Na edição: o saldo que o formulário mostrava ao abrir. */
    previousBalance: z.number().finite().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "CREDIT_CARD") return;
    const required = [
      ["creditLimit", "Informe o limite do cartão"],
      ["closingDay", "Informe o dia de fechamento"],
      ["dueDay", "Informe o dia de vencimento"],
    ] as const;
    for (const [key, message] of required) {
      if (data[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message });
    }
  });

export type AccountInput = Omit<z.input<typeof accountSchema>, "previousBalance">;
export type AccountUpdate = z.input<typeof accountSchema>;

type Tx = Prisma.TransactionClient;

/** Campos de cartão; zerados quando a conta não é um cartão. */
function cardFields(data: z.output<typeof accountSchema>) {
  const isCard = data.type === "CREDIT_CARD";
  return {
    creditLimit: isCard ? data.creditLimit : null,
    closingDay: isCard ? data.closingDay : null,
    dueDay: isCard ? data.dueDay : null,
    brand: isCard ? (data.brand ?? null) : null,
    lastFourDigits: isCard ? (data.lastFourDigits ?? null) : null,
    paymentAccountId: isCard ? (data.paymentAccountId ?? null) : null,
  };
}

/** A conta que paga a fatura precisa ser do próprio usuário e não pode ser um cartão. */
async function checkPaymentAccount(tx: Tx, userId: string, data: z.output<typeof accountSchema>, selfId?: string) {
  if (data.type !== "CREDIT_CARD" || !data.paymentAccountId) return;
  const found =
    data.paymentAccountId !== selfId &&
    (await tx.account.findFirst({ where: { id: data.paymentAccountId, userId, type: { not: "CREDIT_CARD" } }, select: { id: true } }));
  if (!found) throw new UserError("Conta de pagamento inválida");
}

/**
 * Muda o saldo em `delta`. No cartão o valor vira lançamentos nas faturas (ver `spreadAdjustment`),
 * ignorados nos totais, porque não são um gasto novo.
 */
async function adjustBalance(tx: Tx, account: Account, delta: number, description: string) {
  if (!delta) return;
  if (account.type === "CREDIT_CARD") {
    const date = today();
    const [txs, payments] = await Promise.all([
      tx.transaction.findMany({ where: { accountId: account.id }, select: { type: true, amount: true, date: true, invoiceMonth: true } }),
      tx.invoicePayment.findMany({ where: { cardId: account.id }, select: { month: true, amount: true } }),
    ]);
    const invoices = summarizeInvoices(
      account,
      txs.map((t) => ({ ...t, amount: Number(t.amount) })),
      payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      date,
    );
    const entries = spreadAdjustment(
      invoices.map((i) => ({ month: i.month, cents: cents(i.total) - cents(i.paid) })),
      invoiceMonthFor(date, account.closingDay, account.dueDay),
      cents(delta),
      cents(Number(account.currentBalance)),
    );
    await tx.transaction.createMany({
      data: entries.map((e) => ({
        accountId: account.id,
        type: e.cents > 0 ? ("EXPENSE" as const) : ("INCOME" as const),
        amount: Math.abs(e.cents) / 100,
        description,
        date,
        isIgnored: true,
        invoiceMonth: e.month,
      })),
    });
  }
  await applyDeltas(tx, new Map([[account.id, delta]]));
}

const cents = (value: number) => Math.round(value * 100);

export async function insertAccount(userId: string, input: AccountInput) {
  const data = accountSchema.parse(input);
  return moneyTransaction(userId, async (tx) => {
    await checkPaymentAccount(tx, userId, data);
    const account = await tx.account.create({
      data: {
        userId,
        name: data.name,
        type: data.type,
        isBusiness: data.isBusiness ?? false,
        initialBalance: data.balance,
        bankName: data.bankName || null,
        ...cardFields(data),
      },
    });
    await adjustBalance(tx, account, cents(data.balance) / 100, "Saldo inicial da fatura");
    return tx.account.findUniqueOrThrow({ where: { id: account.id } });
  });
}

/** O saldo só muda se o usuário mexeu nele, e pela diferença: não desfaz o que mudou em outra tela. */
export async function editAccount(userId: string, accountId: string, input: AccountUpdate) {
  const data = accountSchema.parse(input);
  id.parse(accountId);
  return moneyTransaction(userId, async (tx) => {
    const current = await tx.account.findFirst({
      where: { id: accountId, userId },
      include: { _count: { select: { transactions: true, transfersIn: true, invoicePayments: true, paidInvoices: true } } },
    });
    if (!current) throw new UserError("Conta não encontrada");
    await checkPaymentAccount(tx, userId, data, accountId);
    // Trocar cartão <-> conta com histórico quebraria o sentido do saldo.
    const kindChanged = (current.type === "CREDIT_CARD") !== (data.type === "CREDIT_CARD");
    if (kindChanged && Object.values(current._count).some((n) => n > 0)) {
      throw new UserError("Esta conta já tem lançamentos; crie outra para mudar entre conta e cartão");
    }
    const account = await tx.account.update({
      where: { id: accountId },
      data: {
        name: data.name,
        type: data.type,
        isBusiness: data.isBusiness,
        // Sem histórico, o saldo recomeça no novo sentido (saldo em conta x valor devido).
        currentBalance: kindChanged ? 0 : undefined,
        bankName: data.bankName || null,
        ...cardFields(data),
      },
    });
    if (kindChanged) await adjustBalance(tx, account, cents(data.balance) / 100, "Saldo inicial da fatura");
    else if (data.previousBalance !== undefined) {
      await adjustBalance(tx, account, (cents(data.balance) - cents(data.previousBalance)) / 100, "Ajuste da fatura");
    }
    // Se a conta virou cartão, ela deixa de poder pagar a fatura de outros cartões.
    if (data.type === "CREDIT_CARD") {
      await tx.account.updateMany({ where: { paymentAccountId: accountId, userId }, data: { paymentAccountId: null } });
    }
    return tx.account.findUniqueOrThrow({ where: { id: accountId } });
  });
}

export interface DeletionImpact {
  transactions: number;
  recurring: number;
  /** Cartão: pagamentos das faturas. Conta: faturas pagas com ela. */
  payments: number;
  /** Transferências com outras contas: impedem a exclusão. */
  transfers: number;
}

async function impactOf(tx: Tx, userId: string, accountId: string): Promise<DeletionImpact> {
  const account = await tx.account.findFirst({
    where: { id: accountId, userId },
    include: { _count: { select: { transactions: true, recurringRules: true, invoicePayments: true, paidInvoices: true } } },
  });
  if (!account) throw new UserError("Conta não encontrada");
  const transfers = await tx.transaction.count({
    where: { OR: [{ accountId, transferAccountId: { not: null } }, { transferAccountId: accountId }] },
  });
  const count = account._count;
  return {
    transactions: count.transactions,
    recurring: count.recurringRules,
    payments: account.type === "CREDIT_CARD" ? count.invoicePayments : count.paidInvoices,
    transfers,
  };
}

export async function deletionImpact(userId: string, accountId: string) {
  id.parse(accountId);
  return impactOf(getPrisma(), userId, accountId);
}

export async function removeAccount(userId: string, accountId: string) {
  id.parse(accountId);
  await moneyTransaction(userId, async (tx) => {
    if ((await impactOf(tx, userId, accountId)).transfers > 0) {
      throw new UserError("Esta conta tem transferências com outras contas. Arquive em vez de excluir.");
    }
    await tx.account.delete({ where: { id: accountId } });
  });
}
