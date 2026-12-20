import { z } from "zod";
import { today } from "@/lib/finance";
import { summarizeInvoice } from "@/lib/invoice";
import { applyDeltas, day, id, money, month, moneyTransaction, UserError } from "./common";

const paySchema = z.object({
  cardId: id,
  month,
  /** Padrão: conta de pagamento do cartão. */
  accountId: id.nullish(),
  /** Padrão: o que falta da fatura. */
  amount: money.optional(),
  paidAt: day.optional(),
});

export type PayInvoiceInput = z.input<typeof paySchema>;

/** Pagamento não é despesa: só baixa o saldo da conta e libera o limite do cartão. */
export async function payCardInvoice(userId: string, input: PayInvoiceInput) {
  const data = paySchema.parse(input);
  return moneyTransaction(userId, async (tx) => {
    const card = await tx.account.findFirst({ where: { id: data.cardId, userId, type: "CREDIT_CARD" } });
    if (!card) throw new UserError("Cartão não encontrado");
    const accountId = data.accountId ?? card.paymentAccountId;
    if (!accountId) throw new UserError("Escolha a conta que vai pagar a fatura");
    const source = await tx.account.findFirst({ where: { id: accountId, userId, type: { not: "CREDIT_CARD" }, archivedAt: null } });
    if (!source) throw new UserError("Conta de pagamento inválida");

    const [txs, payments] = await Promise.all([
      tx.transaction.findMany({ where: { accountId: card.id }, select: { type: true, amount: true, date: true, invoiceMonth: true } }),
      tx.invoicePayment.findMany({ where: { cardId: card.id, month: data.month }, select: { month: true, amount: true } }),
    ]);
    const invoice = summarizeInvoice(
      data.month,
      card,
      txs.map((t) => ({ ...t, amount: Number(t.amount) })),
      payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      today(),
    );
    if (invoice.remaining <= 0) throw new UserError("Esta fatura não tem valor a pagar");
    const amount = data.amount ?? invoice.remaining;
    if (amount > invoice.remaining) throw new UserError("O valor é maior do que falta pagar na fatura");

    const payment = await tx.invoicePayment.create({
      data: { cardId: card.id, accountId: source.id, month: data.month, amount, paidAt: data.paidAt ?? today() },
    });
    await applyDeltas(tx, new Map([[card.id, -amount], [source.id, -amount]]));
    return { paymentId: payment.id, amount };
  });
}

export async function undoCardPayment(userId: string, paymentId: string) {
  id.parse(paymentId);
  return moneyTransaction(userId, async (tx) => {
    const payment = await tx.invoicePayment.findFirst({ where: { id: paymentId, card: { userId } } });
    if (!payment) throw new UserError("Pagamento não encontrado");
    await tx.invoicePayment.delete({ where: { id: payment.id } });
    const amount = Number(payment.amount);
    const deltas = new Map([[payment.cardId, amount]]);
    if (payment.accountId) deltas.set(payment.accountId, amount);
    await applyDeltas(tx, deltas);
    return { amount };
  });
}
