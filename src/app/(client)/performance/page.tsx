import { MonthPicker } from "@/components/dashboard/month-picker";
import { parseMonth } from "@/lib/finance";
import { cn, formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getPerformance } from "@/server/queries/home";
import { applyDueRecurring } from "@/server/recurring";

export default async function PerformancePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);
  await applyDueRecurring(user.id);
  const p = await getPerformance(user.id, month);
  const better = p.balanceDifference >= 0;

  const blocks = [
    { id: "saved", label: "Economizado", value: `${p.savedPercent}%`, note: "das receitas do mês; investimentos contam como economia" },
    {
      id: "difference",
      label: "Balanço x mês anterior",
      value: `${better ? "+" : "-"}${formatBRL(Math.abs(p.balanceDifference))}`,
      note: `${formatBRL(p.current.balance)} agora, ${formatBRL(p.previous.balance)} antes`,
    },
    { id: "income", label: "Receitas", value: formatBRL(p.current.income), note: `antes ${formatBRL(p.previous.income)}` },
    { id: "expense", label: "Despesas", value: formatBRL(p.current.spent), note: `antes ${formatBRL(p.previous.spent)}${p.current.investment ? ` · inclui ${formatBRL(p.current.investment)} em investimentos` : ""}` },
    {
      id: "biggest",
      label: "Maior despesa",
      value: p.biggestExpense ? formatBRL(p.biggestExpense.amount) : "—",
      note: p.biggestExpense?.description ?? "sem despesas no mês",
    },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Meu desempenho</h1>
      <MonthPicker basePath="/performance" month={month} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {blocks.map((b) => (
          <div key={b.id} data-testid={`performance-${b.id}`} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">{b.label}</p>
            <p className={cn("text-xl font-bold", b.id === "difference" && !better ? "text-rose-400" : "text-white")}>{b.value}</p>
            <p className="text-xs text-slate-400">{b.note}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
