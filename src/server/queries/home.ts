import { byCategory, type CategoryInfo } from "@/lib/aggregate";
import { predictedBalance } from "@/lib/balance";
import { classify, monthRange, shiftMonth, totals } from "@/lib/finance";
import { getPrisma } from "@/lib/prisma";
import { getBudgets } from "@/server/queries/budgets";
import { getFlow, type ReportTx } from "@/server/queries/finance";
import { getCardsOverview } from "@/server/queries/invoices";

const cents = (v: number) => Math.round(v * 100);

/**
 * Contas ativas (sem cartões) com saldo atual e previsto: o previsto soma os pendentes
 * até o fim do mês, inclusive os atrasados de meses anteriores.
 */
export async function getAccountBalances(userId: string, month: string) {
  const until = monthRange(month).lt;
  const accounts = await getPrisma().account.findMany({
    where: { userId, archivedAt: null, type: { not: "CREDIT_CARD" } },
    orderBy: { name: "asc" },
    include: {
      transactions: { where: { isPaid: false, date: { lt: until } }, select: { type: true, amount: true, transferAccountId: true } },
      transfersIn: { where: { isPaid: false, date: { lt: until } }, select: { amount: true } },
    },
  });
  const items = accounts.map((a) => {
    const current = Number(a.currentBalance);
    return {
      id: a.id,
      name: a.name,
      type: a.type,
      bankName: a.bankName,
      color: a.color,
      isBusiness: a.isBusiness,
      currentBalance: current,
      predictedBalance: predictedBalance(a.type, current, [
        ...a.transactions
          // Transferência antiga, sem destino, não mexe em saldo.
          .filter((t) => t.type !== "TRANSFER" || t.transferAccountId)
          .map((t) => ({
            type: t.type,
            amount: Number(t.amount),
            isPaid: false,
            transfer: t.type === "TRANSFER" ? ("OUT" as const) : undefined,
          })),
        ...a.transfersIn.map((t) => ({ type: "TRANSFER" as const, amount: Number(t.amount), isPaid: false, transfer: "IN" as const })),
      ]),
    };
  });
  const sum = (key: "currentBalance" | "predictedBalance") => items.reduce((s, a) => s + cents(a[key]), 0) / 100;
  return { accounts: items, currentBalance: sum("currentBalance"), predictedBalance: sum("predictedBalance") };
}

/** Categorias raiz visíveis, para nome/cor/ícone dos gráficos. */
async function categoryInfo(userId: string) {
  const rows = await getPrisma().category.findMany({
    where: { OR: [{ userId: null }, { userId }] },
    select: { id: true, name: true, color: true, icon: true },
  });
  const map = new Map(rows.map((c) => [c.id, c]));
  return (tx: ReportTx): CategoryInfo =>
    map.get(tx.rootCategoryId ?? "") ?? { id: null, name: "Sem categoria", color: null, icon: null };
}

/** Totais do mês. income/expense incluem os pendentes, detalhados em *Pending. */
function monthTotals(txs: ReportTx[]) {
  const pending = totals(txs.filter((t) => !t.isPaid));
  const all = totals(txs);
  return {
    ...all,
    incomePending: pending.income,
    expensePending: (cents(pending.expense) + cents(pending.investment)) / 100,
    /** Despesas + investimentos: o total que aparece no card "Despesas". */
    spent: (cents(all.expense) + cents(all.investment)) / 100,
  };
}

/** Cards do extrato: saldo atual, previsto, receitas, despesas e balanço do mês. */
export async function getMonthSummary(userId: string, month: string) {
  const [balances, txs] = await Promise.all([getAccountBalances(userId, month), getFlow(userId, monthRange(month))]);
  return { month, currentBalance: balances.currentBalance, predictedBalance: balances.predictedBalance, ...monthTotals(txs) };
}

export async function getHomeSummary(userId: string, month: string) {
  const [balances, txs, info, cards, budgets] = await Promise.all([
    getAccountBalances(userId, month),
    getFlow(userId, monthRange(month)),
    categoryInfo(userId),
    getCardsOverview(userId),
    getBudgets(userId, month),
  ]);
  return {
    month,
    ...balances,
    ...monthTotals(txs),
    expenseByCategory: byCategory(txs, "expense", info),
    incomeByCategory: byCategory(txs, "income", info),
    cards,
    budget: { overall: budgets.overall, items: budgets.items },
  };
}

export async function getCategoryReport(userId: string, month: string) {
  const [txs, info] = await Promise.all([getFlow(userId, monthRange(month)), categoryInfo(userId)]);
  return { month, expense: byCategory(txs, "expense", info), income: byCategory(txs, "income", info) };
}

/** Série dos `count` meses até `month`, para os gráficos de linha e barras. */
export async function getMonthlySeries(userId: string, month: string, count = 6) {
  const size = Math.min(Math.max(Math.floor(count) || 6, 1), 24);
  const months = Array.from({ length: size }, (_, i) => shiftMonth(month, i - size + 1));
  const txs = await getFlow(userId, { gte: monthRange(months[0]).gte, lt: monthRange(month).lt });
  return months.map((m) => ({ month: m, ...monthTotals(txs.filter((t) => t.date.toISOString().startsWith(m))) }));
}

/** "Meu desempenho": quanto foi economizado e a comparação com o mês anterior. */
export async function getPerformance(userId: string, month: string) {
  const [previous, current] = await getMonthlySeries(userId, month, 2);
  const txs = await getFlow(userId, monthRange(month));
  const biggest = txs.filter((t) => ["expense", "investment"].includes(classify(t) ?? "")).sort((a, b) => b.amount - a.amount)[0];
  return {
    current,
    previous,
    savedPercent: current.income ? Math.round(((current.income - current.expense) / current.income) * 100) : 0,
    balanceDifference: (cents(current.balance) - cents(previous.balance)) / 100,
    biggestExpense: biggest ? { description: biggest.description, amount: biggest.amount, date: biggest.date } : null,
  };
}

/** Lançamentos do mês agrupados por dia. Ignorados aparecem, mas não somam. */
export async function getCalendar(userId: string, month: string, options?: { onlyPending?: boolean }) {
  const rows = await getPrisma().transaction.findMany({
    where: { account: { userId }, date: monthRange(month), ...(options?.onlyPending ? { isPaid: false } : {}) },
    include: { account: { select: { name: true, type: true } }, category: { select: { id: true, name: true, color: true, icon: true } } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });
  const items = rows.map((t) => ({
    id: t.id,
    type: t.type,
    amount: Number(t.amount),
    description: t.description,
    date: t.date.toISOString().slice(0, 10),
    accountName: t.account.name,
    accountType: t.account.type,
    category: t.category,
    isPaid: t.isPaid,
    isIgnored: t.isIgnored,
  }));
  return [...new Set(items.map((i) => i.date))].map((date) => {
    const list = items.filter((i) => i.date === date);
    const sum = totals(list.map((i) => ({ ...i, date: new Date(date), categoryId: null, rootCategoryId: null, rootCategoryName: null })));
    return { date, income: sum.income, expense: sum.expense, pendingCount: list.filter((i) => !i.isPaid).length, items: list };
  });
}

/** Tags do usuário com quantidade (igual à do extrato aberto pela tag) e totais, sem os ignorados. */
export async function getTags(userId: string, month?: string) {
  const rows = await getPrisma().tag.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    include: {
      transactions: {
        where: month ? { transaction: { date: monthRange(month) } } : {},
        select: { transaction: { select: { type: true, amount: true, isIgnored: true } } },
      },
    },
  });
  return rows.map((tag) => {
    const sum = (type: string) =>
      tag.transactions.filter((t) => t.transaction.type === type && !t.transaction.isIgnored).reduce((s, t) => s + cents(Number(t.transaction.amount)), 0) / 100;
    return { id: tag.id, name: tag.name, color: tag.color, count: tag.transactions.length, income: sum("INCOME"), expense: sum("EXPENSE") };
  });
}
