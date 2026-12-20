import { nextMonthly } from "./recurrence";

export type InstallmentPeriod = "WEEKLY" | "MONTHLY" | "YEARLY";

/** Divide o valor total em `count` parcelas; os centavos que sobram vão nas primeiras. */
export function splitInstallments(total: number, count: number): number[] {
  const cents = Math.round(total * 100);
  if (!Number.isInteger(count) || count < 1 || cents < count) {
    throw new RangeError("Parcelamento inválido: cada parcela precisa ter ao menos um centavo.");
  }
  const base = Math.floor(cents / count);
  const rest = cents - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i < rest ? 1 : 0)) / 100);
}

/** Datas das parcelas, mantendo o dia da primeira (31/jan, 28/fev, 31/mar). */
export function installmentDates(first: Date, count: number, period: InstallmentPeriod = "MONTHLY"): Date[] {
  const y = first.getUTCFullYear();
  const m = first.getUTCMonth();
  const day = first.getUTCDate();
  const dates = [first];
  for (let i = 1; i < count; i += 1) {
    if (period === "MONTHLY") dates.push(nextMonthly(dates[i - 1], day));
    else if (period === "WEEKLY") dates.push(new Date(Date.UTC(y, m, day + 7 * i)));
    else dates.push(new Date(Date.UTC(y + i, m, Math.min(day, new Date(Date.UTC(y + i, m + 1, 0)).getUTCDate()))));
  }
  return dates;
}
