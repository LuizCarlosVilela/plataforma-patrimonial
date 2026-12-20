/** Próximo mês no mesmo dia-âncora, limitado ao último dia (31/jan → 28/fev → 31/mar). */
export function nextMonthly(date: Date, anchorDay: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(anchorDay, lastDay)));
}

/**
 * Datas ainda não lançadas de uma regra, dentro de [gte, lt). Parte de `nextDate`, o cursor do que
 * já virou lançamento, então o previsto nunca repete o que foi lançado.
 */
export function upcomingDates(nextDate: Date, anchorDay: number, range: { gte?: Date; lt: Date }): Date[] {
  const dates: Date[] = [];
  let date = nextDate;
  for (let i = 0; i < 1200 && date < range.lt; i += 1) {
    if (!range.gte || date >= range.gte) dates.push(date);
    date = nextMonthly(date, anchorDay);
  }
  return dates;
}
