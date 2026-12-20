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
