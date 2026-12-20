import { monthLabel } from "@/lib/finance";
import { cn, formatBRL } from "@/lib/utils";

export function MonthSummaryCards({
  summary,
}: {
  summary: { month: string; currentBalance: number; predictedBalance: number; income: number; spent: number; balance: number };
}) {
  const cards = [
    { id: "current", label: "Saldo atual", value: summary.currentBalance, color: "text-white" },
    { id: "predicted", label: "Saldo previsto", value: summary.predictedBalance, color: "text-slate-300" },
    { id: "income", label: "Receitas", value: summary.income, color: "text-emerald-400" },
    { id: "expense", label: "Despesas", value: summary.spent, color: "text-rose-400" },
    { id: "balance", label: "Balanço do mês", value: summary.balance, color: "text-white" },
  ];
  return (
    <section aria-label={`Resumo de ${monthLabel(summary.month)}`} className="grid grid-cols-2 lg:grid-cols-5 gap-2 mb-4">
      {cards.map((c) => (
        <div key={c.id} data-testid={`summary-${c.id}`} className={cn("bg-slate-900/70 border border-slate-800 rounded-xl p-3", c.id === "balance" && "col-span-2 lg:col-span-1")}>
          <p className="text-xs text-slate-400">{c.label}</p>
          <p className={cn("text-sm font-bold", c.color)}>{formatBRL(c.value)}</p>
        </div>
      ))}
    </section>
  );
}
