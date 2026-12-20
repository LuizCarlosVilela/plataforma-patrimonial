import { today } from "@/lib/finance";
import { invoiceDates, invoiceMonthFor, invoiceMonthOf, summarizeInvoice, summarizeInvoices, type InvoiceSummary } from "@/lib/invoice";
import { getPrisma } from "@/lib/prisma";
import { getPredicted } from "@/server/recurring";

async function loadCards(userId: string, cardId?: string) {
  const rows = await getPrisma().account.findMany({
    where: { userId, type: "CREDIT_CARD", ...(cardId ? { id: cardId } : { archivedAt: null }) },
    orderBy: { name: "asc" },
    include: {
      transactions: {
        include: { category: { select: { id: true, name: true, color: true, icon: true } } },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      },
      invoicePayments: { include: { account: { select: { name: true } } }, orderBy: { paidAt: "desc" } },
    },
  });
  return rows.map((card) => {
    const limit = Number(card.creditLimit ?? 0);
    const used = Number(card.currentBalance);
    return {
      card: {
        id: card.id,
        name: card.name,
        brand: card.brand,
        bankName: card.bankName,
        color: card.color,
        closingDay: card.closingDay,
        dueDay: card.dueDay,
        paymentAccountId: card.paymentAccountId,
        archived: card.archivedAt !== null,
        limit,
        used,
        available: Math.round((limit - used) * 100) / 100,
        usedPercent: limit > 0 ? Math.round((used / limit) * 100) : 0,
      },
      txs: card.transactions.map((t) => ({ ...t, amount: Number(t.amount) })),
      payments: card.invoicePayments.map((p) => ({
        id: p.id,
        month: p.month,
        amount: Number(p.amount),
        paidAt: p.paidAt,
        accountName: p.account?.name ?? null,
      })),
    };
  });
}

/**
 * Cartões ativos com a fatura aberta de hoje (`current`) e as fechadas/vencidas com saldo (`pending`).
 */
export async function getCardsOverview(userId: string) {
  const now = today();
  const cards = (await loadCards(userId)).map(({ card, txs, payments }) => {
    let month = invoiceMonthFor(now, card.closingDay, card.dueDay);
    const current = summarizeInvoice(month, card, txs, payments, now);
    month = current.month;
    const pending: InvoiceSummary[] = summarizeInvoices(card, txs, payments, now).filter(
      (i) => i.month < month && i.remaining > 0,
    );
    return { ...card, current, pending };
  });
  const sum = (values: number[]) => values.reduce((s, v) => s + Math.round(v * 100), 0) / 100;
  return {
    cards,
    totalUsed: sum(cards.map((c) => c.used)),
    totalAvailable: sum(cards.map((c) => c.available)),
    totalOpen: sum(cards.map((c) => c.current.remaining)),
    totalClosed: sum(cards.flatMap((c) => c.pending.map((i) => i.remaining))),
  };
}

/** Uma fatura com itens e pagamentos; sem `month`, a de hoje. null se o cartão não for do usuário. */
export async function getInvoice(userId: string, cardId: string, month?: string) {
  const [loaded] = await loadCards(userId, cardId || "-");
  if (!loaded) return null;
  const { card, txs, payments } = loaded;
  const now = today();
  const selected = month && /^20\d{2}-(0[1-9]|1[0-2])$/.test(month) ? month : invoiceMonthFor(now, card.closingDay, card.dueDay);
  // Fixas que ainda vão cair nesta fatura: informativas, só entram no valor a pagar quando lançadas.
  const predicted = (await getPredicted(userId, { lt: invoiceDates(selected, card.closingDay, card.dueDay).period.lt }))
    .filter((p) => p.account.id === card.id && p.invoiceMonth === selected)
    .map((p) => ({ id: p.id, type: p.type, amount: p.amount, description: p.description, date: p.date }));
  return {
    card,
    predicted,
    invoice: summarizeInvoice(selected, card, txs, payments, now),
    items: txs
      .filter((t) => t.type !== "TRANSFER" && invoiceMonthOf(t, card) === selected)
      .map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        description: t.description,
        date: t.date,
        category: t.category,
        installmentGroupId: t.installmentGroupId,
        installmentNumber: t.installmentNumber,
        installmentTotal: t.installmentTotal,
        recurringRuleId: t.recurringRuleId,
        isIgnored: t.isIgnored,
      })),
    payments: payments.filter((p) => p.month === selected),
  };
}

/** Todas as faturas do cartão, da mais nova para a mais antiga. */
export async function getInvoiceHistory(userId: string, cardId: string) {
  const [loaded] = await loadCards(userId, cardId || "-");
  if (!loaded) return null;
  return { card: loaded.card, invoices: summarizeInvoices(loaded.card, loaded.txs, loaded.payments, today()).reverse() };
}
