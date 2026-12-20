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

/** `total` = compras menos estornos da fatura; `paid` = pagamentos mais crédito usado. */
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
  /** Crédito de faturas anteriores (estorno, exclusão ou ajuste) usado nesta. */
  credit: number;
  /** Quanto falta pagar, já descontado o crédito (nunca negativo). */
  remaining: number;
  status: InvoiceStatus;
}

/** Fatura em que o lançamento caiu; os antigos, sem mês gravado, seguem a data. */
export function invoiceMonthOf(tx: { date: Date; invoiceMonth: string | null }, card: InvoiceCard): string {
  return tx.invoiceMonth ?? invoiceMonthFor(tx.date, card.closingDay, card.dueDay);
}

/**
 * O que uma fatura recebeu a mais (pago além do total, ou total negativo) vira crédito das seguintes,
 * consumido em ordem. Assim, pagar uma fatura posterior nunca cobra de novo o que já é crédito.
 * O crédito não volta para faturas anteriores. `total` e `paid` continuam sendo os da própria fatura.
 */
export function summarizeInvoice(
  month: string,
  card: InvoiceCard,
  txs: InvoiceTx[],
  payments: { month: string; amount: number }[],
  today: Date
): InvoiceSummary {
  const sums = invoiceSums(card, txs, payments);
  let available = 0;
  for (const [other, sum] of [...sums].sort(([a], [b]) => a.localeCompare(b))) {
    if (other >= month) break;
    available = carry(available, sum);
  }
  return summary(month, card, sums.get(month), available, today);
}

/** Todas as faturas com compra ou pagamento, da mais antiga para a mais nova. */
export function summarizeInvoices(
  card: InvoiceCard,
  txs: InvoiceTx[],
  payments: { month: string; amount: number }[],
  today: Date
): InvoiceSummary[] {
  let available = 0;
  return [...invoiceSums(card, txs, payments)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, sum]) => {
      const invoice = summary(month, card, sum, available, today);
      available = carry(available, sum);
      return invoice;
    });
}

interface Sum {
  total: number;
  paid: number;
}

/** Total e pago de cada fatura, em centavos. */
function invoiceSums(card: InvoiceCard, txs: InvoiceTx[], payments: { month: string; amount: number }[]): Map<string, Sum> {
  const sums = new Map<string, Sum>();
  const at = (month: string) => {
    let sum = sums.get(month);
    if (!sum) sums.set(month, (sum = { total: 0, paid: 0 }));
    return sum;
  };
  for (const tx of txs) {
    if (tx.type === "TRANSFER") continue;
    at(invoiceMonthOf(tx, card)).total += (tx.type === "EXPENSE" ? 1 : -1) * Math.round(tx.amount * 100);
  }
  for (const p of payments) at(p.month).paid += Math.round(p.amount * 100);
  return sums;
}

/** Crédito (centavos) que sobra depois de uma fatura. */
function carry(available: number, { total, paid }: Sum): number {
  const net = total - paid;
  return net < 0 ? available - net : available - Math.min(available, net);
}

function summary(month: string, card: InvoiceCard, sum: Sum | undefined, available: number, today: Date): InvoiceSummary {
  const { total, paid } = sum ?? { total: 0, paid: 0 };
  const credit = Math.min(available, Math.max(0, total - paid));
  const dates = invoiceDates(month, card.closingDay, card.dueDay);
  return {
    ...dates,
    month,
    total: total / 100,
    paid: paid / 100,
    credit: credit / 100,
    remaining: Math.max(0, total - paid - credit) / 100,
    status: invoiceStatus(dates, total / 100, (paid + credit) / 100, today),
  };
}

/**
 * Lançamentos (em centavos, por fatura) que levam as faturas a um ajuste de `delta` no saldo devido.
 * `nets` é total menos pago de cada fatura; `balance` é o saldo do cartão antes do ajuste.
 * Aumento entra na fatura aberta. Redução quita da fatura mais antiga para a mais nova, e a sobra vira
 * crédito na aberta. Crédito que já existia numa fatura abate a dívida mais antiga das outras, e o que
 * sobrar dele passa para a aberta, onde as próximas compras o consomem.
 */
export function spreadAdjustment(nets: { month: string; cents: number }[], open: string, delta: number, balance: number) {
  const before = new Map(nets.map((n) => [n.month, n.cents]));
  if (!before.has(open)) before.set(open, 0);
  const after = new Map(before);
  const months = [...after.keys()].sort();
  const add = (month: string, cents: number) => after.set(month, after.get(month)! + cents);

  if (delta > 0) add(open, delta);
  else {
    let left = -delta;
    for (const month of months) {
      const paid = Math.max(0, Math.min(after.get(month)!, left));
      add(month, -paid);
      left -= paid;
    }
    // Saldo antigo que não está em nenhuma fatura absorve a redução sem lançamento.
    const outside = balance - [...before.values()].reduce((sum, cents) => sum + cents, 0);
    add(open, -Math.max(0, left - Math.max(0, outside)));
  }

  for (const credit of months) {
    for (const debt of months) {
      const moved = Math.min(-after.get(credit)!, after.get(debt)!);
      if (moved <= 0) continue;
      add(credit, moved);
      add(debt, -moved);
    }
    const left = after.get(credit)!;
    if (credit !== open && left < 0) {
      add(credit, -left);
      add(open, left);
    }
  }
  return months.map((month) => ({ month, cents: after.get(month)! - before.get(month)! })).filter((e) => e.cents !== 0);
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
