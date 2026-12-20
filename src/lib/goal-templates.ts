export const GOAL_TEMPLATES = [
  { title: "Reserva de emergência", target: 15000, months: 12, hint: "Sugestão: 6 meses das suas despesas, em 1 ano." },
  { title: "Carro", target: 50000, months: 36, hint: "Sugestão: R$ 50 mil em 3 anos." },
  { title: "Casa", target: 60000, months: 60, hint: "Sugestão: entrada de R$ 60 mil em 5 anos." },
  { title: "Reforma", target: 20000, months: 18, hint: "Sugestão: R$ 20 mil em 1 ano e meio." },
  { title: "Viagem", target: 8000, months: 12, hint: "Sugestão: R$ 8 mil em 1 ano." },
  { title: "Despesas médicas", target: 10000, months: 12, hint: "Sugestão: R$ 10 mil em 1 ano." },
  { title: "Quitar dívida", target: 10000, months: 12, hint: "Informe o total da dívida; sugestão de prazo: 1 ano." },
] as const;

/** "YYYY-MM-DD" daqui a `months` meses, sem passar para o mês seguinte (31/01 + 1 = 28/02). */
function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Valor e prazo sugeridos pelo modelo; null para meta personalizada. */
export function goalSuggestion(title: string, today: string, monthlyExpense = 0) {
  const template = GOAL_TEMPLATES.find((t) => t.title === title);
  if (!template) return null;
  const reserve = template.title === "Reserva de emergência" && monthlyExpense > 0;
  return {
    // Arredondado para a centena de cima.
    target: reserve ? Math.ceil((monthlyExpense * 6) / 100) * 100 : template.target,
    date: addMonths(today, template.months),
    hint: template.hint,
  };
}
