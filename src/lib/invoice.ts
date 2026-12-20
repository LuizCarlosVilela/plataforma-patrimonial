/**
 * Fatura do cartão. A fatura "YYYY-MM" é identificada pelo mês do vencimento.
 * Compra antes do dia de fechamento entra na fatura que fecha naquele mês; no dia do
 * fechamento ou depois, na seguinte. Dias além do fim do mês valem o último dia.
 * Datas são UTC à meia-noite, como as colunas @db.Date.
 */
import { shiftMonth } from "./finance";

export type InvoiceStatus = "OPEN" | "CLOSED" | "OVERDUE" | "PAID";

function dayOfMonth(month: string, day: number): Date {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1, Math.min(day, lastDay)));
}

/** Meses entre o fechamento e o vencimento: 1 quando o vencimento cai no mês seguinte. */
function dueOffset(closingDay: number, dueDay: number | null): number {
  return dueDay !== null && dueDay <= closingDay ? 1 : 0;
}

/** Fatura de uma compra. Sem dia de fechamento, é o próprio mês da compra. */
export function invoiceMonthFor(date: Date, closingDay: number | null, dueDay: number | null): string {
  const month = date.toISOString().slice(0, 7);
  if (closingDay === null) return month;
  const closingMonth = date >= dayOfMonth(month, closingDay) ? shiftMonth(month, 1) : month;
  return shiftMonth(closingMonth, dueOffset(closingDay, dueDay));
}

export interface InvoiceDates {
  /** Compras da fatura: gte <= data < lt. */
  period: { gte: Date; lt: Date };
  closingDate: Date;
  dueDate: Date;
}

/** Sem dia de fechamento, o período é o mês civil. */
export function invoiceDates(month: string, closingDay: number | null, dueDay: number | null): InvoiceDates {
  if (closingDay === null) {
    const lt = dayOfMonth(shiftMonth(month, 1), 1);
    const lastDate = dayOfMonth(month, 31);
    return {
      period: { gte: dayOfMonth(month, 1), lt },
      closingDate: lastDate,
      dueDate: dueDay === null ? lastDate : dayOfMonth(month, dueDay),
    };
  }
  const closingMonth = shiftMonth(month, -dueOffset(closingDay, dueDay));
  const closingDate = dayOfMonth(closingMonth, closingDay);
  return {
    period: { gte: dayOfMonth(shiftMonth(closingMonth, -1), closingDay), lt: closingDate },
    closingDate,
    dueDate: dueDay === null ? closingDate : dayOfMonth(month, dueDay),
  };
}

/** `total` = compras menos estornos da fatura; `paid` = soma dos pagamentos. */
export function invoiceStatus(dates: InvoiceDates, total: number, paid: number, today: Date): InvoiceStatus {
  const closed = today >= dates.closingDate;
  const settled = Math.round(paid * 100) >= Math.round(total * 100);
  if (settled && paid > 0) return "PAID";
  if (!closed) return "OPEN";
  return !settled && today > dates.dueDate ? "OVERDUE" : "CLOSED";
}

export interface InvoiceCard {
  closingDay: number | null;
  dueDay: number | null;
}

export interface InvoiceTx {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  date: Date;
  invoiceMonth: string | null;
}

export interface InvoiceSummary extends InvoiceDates {
  month: string;
  total: number;
  paid: number;
  /** Quanto falta pagar (nunca negativo). */
  remaining: number;
  status: InvoiceStatus;
}

/** Fatura em que o lançamento caiu; os antigos, sem mês gravado, seguem a data. */
export function invoiceMonthOf(tx: { date: Date; invoiceMonth: string | null }, card: InvoiceCard): string {
  return tx.invoiceMonth ?? invoiceMonthFor(tx.date, card.closingDay, card.dueDay);
}

export function summarizeInvoice(
  month: string,
  card: InvoiceCard,
  txs: InvoiceTx[],
  payments: { month: string; amount: number }[],
  today: Date
): InvoiceSummary {
  let total = 0;
  for (const tx of txs) {
    if (tx.type === "TRANSFER" || invoiceMonthOf(tx, card) !== month) continue;
    total += (tx.type === "EXPENSE" ? 1 : -1) * Math.round(tx.amount * 100);
  }
  const paid = payments.filter((p) => p.month === month).reduce((sum, p) => sum + Math.round(p.amount * 100), 0);
  const dates = invoiceDates(month, card.closingDay, card.dueDay);
  return {
    ...dates,
    month,
    total: total / 100,
    paid: paid / 100,
    remaining: Math.max(0, total - paid) / 100,
    status: invoiceStatus(dates, total / 100, paid / 100, today),
  };
}

/** Todas as faturas com compra ou pagamento, da mais antiga para a mais nova. */
export function summarizeInvoices(
  card: InvoiceCard,
  txs: InvoiceTx[],
  payments: { month: string; amount: number }[],
  today: Date
): InvoiceSummary[] {
  const months = new Set([...txs.filter((t) => t.type !== "TRANSFER").map((t) => invoiceMonthOf(t, card)), ...payments.map((p) => p.month)]);
  return [...months].sort().map((month) => summarizeInvoice(month, card, txs, payments, today));
}

/**
 * Fatura no formulário de lançamento. `picked` é a escolha do usuário (null: não mexeu; "": pela data).
 * Sem escolha, a fatura que já estava (`kept`) só vale enquanto data e cartão não mudam.
 * `value` é o que o campo mostra; `send` é o que vai ao servidor (undefined: não enviar).
 */
export function invoiceChoice(picked: string | null, kept: string | null | undefined, moved: boolean, editing: boolean) {
  if (picked !== null) return { value: picked, send: picked || null };
  const value = moved ? "" : (kept ?? "");
  // Na edição o servidor mantém ou recalcula sozinho; no lançamento novo a fatura de origem precisa ir.
  return { value, send: editing ? undefined : value || undefined };
}
