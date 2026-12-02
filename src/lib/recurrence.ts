/** Próximo mês no mesmo dia-âncora, limitado ao último dia (31/jan → 28/fev → 31/mar). */
export function nextMonthly(date: Date, anchorDay: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(anchorDay, lastDay)));
}
