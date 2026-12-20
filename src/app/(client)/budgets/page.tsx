import { BudgetActions, BudgetForm, CopyBudgets } from "@/components/budgets/budget-forms";
import { Bar } from "@/components/cards/limit-bar";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { parseMonth, shiftMonth } from "@/lib/finance";
import { getPrisma } from "@/lib/prisma";
import { cn, formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getBudgets } from "@/server/queries/budgets";
import { applyDueRecurring } from "@/server/recurring";

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);
  await applyDueRecurring(user.id);
  const [{ items, overall, summary }, categories] = await Promise.all([
    getBudgets(user.id, month),
    getPrisma().category.findMany({
      where: { archivedAt: null, OR: [{ userId: null }, { userId: user.id }], AND: { OR: [{ kind: null }, { kind: "EXPENSE" }] } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const status = (remaining: number) => (remaining < 0 ? `Excedido ${formatBRL(-remaining)}` : `Restam ${formatBRL(remaining)}`);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Orçamentos</h1>
      <MonthPicker basePath="/budgets" month={month} />

      <section data-testid="budget-overall" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
        <div className="flex justify-between gap-2 text-sm">
          <span className="text-slate-300">Geral: {formatBRL(overall.total)} de {formatBRL(overall.amount)}</span>
          <span className={cn("font-semibold", overall.remaining < 0 ? "text-rose-400" : "text-white")}>{status(overall.remaining)}</span>
        </div>
        <Bar percent={overall.percentPlanned} over={overall.remaining < 0} label="Orçamento geral" />
        <p className="text-xs text-slate-400">{overall.percentPaid}% pago · {overall.percentPlanned}% previsto</p>
      </section>

      {items.map((b) => (
        <section key={b.id} data-testid="budget-item" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 text-white min-w-0">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: b.color ?? "#b08a3e" }} />
              <span className="truncate">{b.name}</span>
            </span>
            <span className={cn("shrink-0", b.remaining < 0 ? "text-rose-400" : "text-slate-200")}>{status(b.remaining)}</span>
          </div>
          <Bar percent={b.percentPlanned} over={b.remaining < 0} label={`Orçamento de ${b.name}`} />
          <p className="text-xs text-slate-400">
            Meta {formatBRL(b.amount)} · pagas {formatBRL(b.paid)} · previstas {formatBRL(b.pending)} · total {formatBRL(b.total)}
          </p>
          <BudgetActions id={b.id} categoryId={b.categoryId} month={month} amount={b.amount} name={b.name} />
        </section>
      ))}
      {items.length === 0 && <p className="text-sm text-slate-400">Nenhum orçamento neste mês.</p>}

      <CopyBudgets key={month} from={shiftMonth(month, -1)} to={month} />
      <BudgetForm key={`form-${month}`} month={month} categories={categories} />

      <section data-testid="budget-summary" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-1 text-sm">
        <h2 className="font-semibold text-slate-200">Resumo</h2>
        {[
          ["Receitas do mês", formatBRL(summary.income)],
          ["Despesas planejadas", formatBRL(summary.plannedExpense)],
          ["Saldo planejado", formatBRL(summary.plannedBalance)],
          ["Economia planejada", `${summary.savingsPercent}%`],
        ].map(([label, value]) => (
          <p key={label} className="flex justify-between">
            <span className="text-slate-400">{label}</span>
            <span className="text-white">{value}</span>
          </p>
        ))}
      </section>
    </div>
  );
}
