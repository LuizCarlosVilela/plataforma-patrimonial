import { classify, type FlowTx } from "./finance";

export interface CategoryInfo {
  id: string | null;
  name: string;
  color: string | null;
  icon: string | null;
}

export interface CategoryTotal extends CategoryInfo {
  total: number;
  percent: number;
}

/** Total por categoria raiz, do maior para o menor. Investimentos entram nas despesas. */
export function byCategory<T extends FlowTx>(txs: T[], side: "income" | "expense", info: (tx: T) => CategoryInfo): CategoryTotal[] {
  const map = new Map<string | null, CategoryInfo & { cents: number }>();
  let sum = 0;
  for (const tx of txs) {
    const flow = classify(tx);
    if (!flow || (flow === "income") !== (side === "income")) continue;
    const category = info(tx);
    const cents = Math.round(tx.amount * 100);
    const entry = map.get(category.id) ?? { ...category, cents: 0 };
    entry.cents += cents;
    map.set(category.id, entry);
    sum += cents;
  }
  return [...map.values()]
    .sort((a, b) => b.cents - a.cents)
    .map(({ cents, ...category }) => ({ ...category, total: cents / 100, percent: sum ? Math.round((cents / sum) * 1000) / 10 : 0 }));
}

export interface BudgetTx extends FlowTx {
  isPaid: boolean;
}

export interface BudgetProgress {
  amount: number;
  paid: number;
  pending: number;
  total: number;
  /** Negativo: orçamento excedido. */
  remaining: number;
  percentPaid: number;
  percentPlanned: number;
}

function progress(amountCents: number, txs: BudgetTx[]): BudgetProgress {
  let paid = 0;
  let pending = 0;
  for (const tx of txs) {
    const cents = Math.round(tx.amount * 100);
    if (tx.isPaid) paid += cents;
    else pending += cents;
  }
  const percent = (v: number) => (amountCents ? Math.round((v / amountCents) * 100) : 0);
  return {
    amount: amountCents / 100,
    paid: paid / 100,
    pending: pending / 100,
    total: (paid + pending) / 100,
    remaining: (amountCents - paid - pending) / 100,
    percentPaid: percent(paid),
    percentPlanned: percent(paid + pending),
  };
}

/**
 * Gasto de cada orçamento (a categoria inclui as subcategorias) e o geral. No geral, um lançamento
 * conta uma vez, e o valor planejado de uma subcategoria cuja principal também tem orçamento não soma de novo.
 */
export function budgetProgress<B extends { categoryId: string; parentId: string | null; amount: number }>(budgets: B[], txs: BudgetTx[]) {
  const expenses = txs.filter((tx) => {
    const flow = classify(tx);
    return flow === "expense" || flow === "investment";
  });
  const matches = (b: B, tx: BudgetTx) => tx.categoryId === b.categoryId || tx.rootCategoryId === b.categoryId;
  const budgeted = new Set(budgets.map((b) => b.categoryId));
  const planned = budgets
    .filter((b) => !b.parentId || !budgeted.has(b.parentId))
    .reduce((sum, b) => sum + Math.round(b.amount * 100), 0);
  return {
    items: budgets.map((b) => ({ ...b, ...progress(Math.round(b.amount * 100), expenses.filter((tx) => matches(b, tx))) })),
    overall: progress(planned, expenses.filter((tx) => budgets.some((b) => matches(b, tx)))),
  };
}
