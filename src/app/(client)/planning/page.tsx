import { MoneyInput } from "@/components/forms/money-input";
import { ActionForm } from "@/components/forms/action-form";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { monthRange, parseMonth, totals } from "@/lib/finance";
import { fieldClass } from "@/lib/form";
import { getPrisma } from "@/lib/prisma";
import { cn, formatBRL } from "@/lib/utils";
import { savePlan } from "@/server/actions/planning";
import { requireUser } from "@/server/auth/session";
import { getFlow } from "@/server/queries/finance";

export default async function PlanningPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);
  const [plan, flow] = await Promise.all([
    getPrisma().monthlyPlan.findUnique({ where: { userId: user.id } }),
    getFlow(user.id, monthRange(month)),
  ]);
  const done = totals(flow);

  const rows = [
    { key: "incomeTarget", label: "Entradas", target: Number(plan?.incomeTarget ?? 0), value: done.income, bar: "bg-emerald-500" },
    { key: "expenseTarget", label: "Gastos (sem investimentos)", target: Number(plan?.expenseTarget ?? 0), value: done.expense, bar: "bg-rose-500" },
    { key: "investmentTarget", label: "Investimentos", target: Number(plan?.investmentTarget ?? 0), value: done.investment, bar: "bg-sky-500" },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Planejamento</h1>
      <MonthPicker basePath="/planning" month={month} />
      {rows.map((r) => {
        const pct = r.target > 0 ? Math.round((r.value / r.target) * 100) : 0;
        const over = r.key === "expenseTarget" && r.target > 0 && r.value > r.target;
        return (
          <div key={r.key} data-testid={`plan-${r.key}`} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-slate-300">{r.label}</span>
              <span className={cn("font-semibold", over ? "text-rose-400" : "text-white")}>
                {formatBRL(r.value)} de {formatBRL(r.target)} ({pct}%)
              </span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div className={cn("h-full", r.bar)} style={{ width: `${Math.min(pct, 100)}%` }} />
            </div>
            {over && <p className="text-xs text-rose-400 mt-1">Limite de gastos ultrapassado</p>}
          </div>
        );
      })}

      <ActionForm action={savePlan} submitLabel="Salvar planejamento" testId="plan-form">
        <p className="text-sm font-semibold text-slate-200">Valores planejados por mês</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {rows.map((r) => (
            <label key={r.key} className="text-xs text-slate-400">
              {r.label}
              <MoneyInput name={r.key} defaultValue={r.target || undefined} className={fieldClass} />
            </label>
          ))}
        </div>
      </ActionForm>
    </div>
  );
}
