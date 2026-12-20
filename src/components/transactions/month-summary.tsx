import { monthLabel } from "@/lib/finance";
import { cn, formatBRL } from "@/lib/utils";

export function MonthSummaryCards({
  summary,
  period,
}: {
  summary: { month: string; currentBalance: number; predictedBalance: number; income: number; spent: number; balance: number };
  /** Descrição do período quando não é um mês, já com a preposição ("de ... até ...", "a partir de ..."). */
  period?: string;
}) {
  const cards = [
    { id: "current", label: "Saldo atual", value: summary.currentBalance, color: "text-white" },
    { id: "predicted", label: period ? `Previsto (fim de ${monthLabel(summary.month)})` : "Saldo previsto", value: summary.predictedBalance, color: "text-slate-300" },
    { id: "income", label: "Receitas", value: summary.income, color: "text-emerald-400" },
    { id: "expense", label: "Despesas", value: summary.spent, color: "text-rose-400" },
    { id: "balance", label: period ? "Balanço do período" : "Balanço do mês", value: summary.balance, color: "text-white" },
  ];
  return (
    <section aria-label={`Resumo ${period ?? `de ${monthLabel(summary.month)}`}`} className="grid grid-cols-3 lg:grid-cols-5 gap-1.5 sm:gap-2 mb-4">
      {period && <p data-testid="summary-period" className="col-span-full text-xs text-slate-400">Receitas, despesas e balanço {period}, em todas as contas.</p>}
      {cards.map((c) => (
        <div key={c.id} data-testid={`summary-${c.id}`} className={cn("bg-slate-900/70 border border-slate-800 rounded-xl p-2 sm:p-3 min-w-0", c.id === "balance" && "col-span-2 lg:col-span-1")}>
          <p className="text-[11px] sm:text-xs text-slate-400 leading-tight">{c.label}</p>
          <p className={cn("text-xs sm:text-sm font-bold break-words", c.color)}>{formatBRL(c.value)}</p>
        </div>
      ))}
    </section>
  );
}
