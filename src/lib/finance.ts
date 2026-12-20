export const INVESTMENT_CATEGORY_IDS = ["cat-investimentos", "cat-aposentadoria"];

export interface FlowTx {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  date: Date;
  accountType: string;
  categoryId: string | null;
  /** Lançamento marcado como ignorado: fora de todos os totais. */
  isIgnored?: boolean;
  /** Categoria raiz (a própria, quando não é subcategoria). */
  rootCategoryId: string | null;
  rootCategoryName: string | null;
}

export interface Totals {
  income: number;
  expense: number;
  investment: number;
  balance: number;
}

export type Flow = "income" | "expense" | "investment" | null;

/** Transferências e pagamentos/estornos em cartão não contam como entrada nem gasto. */
export function classify(tx: FlowTx): Flow {
  if (tx.isIgnored || tx.type === "TRANSFER") return null;
  if (tx.type === "INCOME") return tx.accountType === "CREDIT_CARD" ? null : "income";
  const root = tx.rootCategoryId;
  return root && INVESTMENT_CATEGORY_IDS.includes(root) ? "investment" : "expense";
}

export function totals(txs: FlowTx[]): Totals {
  const sum = { income: 0, expense: 0, investment: 0 };
  for (const tx of txs) {
    const flow = classify(tx);
    if (flow) sum[flow] += Math.round(tx.amount * 100);
  }
  return {
    income: sum.income / 100,
    expense: sum.expense / 100,
    investment: sum.investment / 100,
    balance: (sum.income - sum.expense - sum.investment) / 100,
  };
}

/** "YYYY-MM" válido ou o mês atual (horário de Brasília). */
export function parseMonth(value: string | string[] | undefined): string {
  if (typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value)) return value;
  return today().toISOString().slice(0, 7);
}

/** Hoje no horário de Brasília, à meia-noite UTC (como as colunas @db.Date). */
export function today(): Date {
  return new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()));
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function monthRange(month: string): { gte: Date; lt: Date } {
  return { gte: new Date(`${month}-01T00:00:00Z`), lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`) };
}

/**
 * Período de uma consulta. Sem data final, vai até o fim do mês atual (ou do mês de `from`, se for
 * posterior), para o total do mês incluir os lançamentos que ainda vão vencer.
 */
export function queryPeriod(from?: string, to?: string, now: Date = today()): { from: Date; to: Date } {
  const current = now.toISOString().slice(0, 7);
  const start = from ? new Date(from) : monthRange(current).gte;
  const fromMonth = start.toISOString().slice(0, 7);
  const end = to ? new Date(to) : new Date(monthRange(fromMonth > current ? fromMonth : current).lt.getTime() - 86_400_000);
  return { from: start, to: end };
}

export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "YYYY-MM-DD" à meia-noite UTC; undefined se não for uma data. */
export function parseDay(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
