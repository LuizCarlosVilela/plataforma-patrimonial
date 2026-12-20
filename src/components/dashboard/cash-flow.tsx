import Link from "next/link";
import { MonthPicker } from "./month-picker";
import { monthRange, shiftMonth, totals, type FlowTx } from "@/lib/finance";
import { Donut } from "@/components/charts/donut";
import type { getHomeSummary } from "@/server/queries/home";
import { cn, formatBRL } from "@/lib/utils";
import { getFlow } from "@/server/queries/finance";

const MONTH_NAMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Séries do gráfico: últimos 6 meses ou últimos 5 anos, terminando no mês selecionado. */
function series(txs: FlowTx[], month: string, view: "month" | "year") {
  const year = Number(month.slice(0, 4));
  const keys =
    view === "year"
      ? Array.from({ length: 5 }, (_, i) => String(year - 4 + i))
      : Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  return keys.map((key) => {
    const inKey = txs.filter((t) => t.date.toISOString().startsWith(key));
    const t = totals(inKey);
    return {
      key,
      label: view === "year" ? key : MONTH_NAMES[Number(key.slice(5)) - 1],
      income: t.income,
      // Despesas incluem investimentos, como nos cards e nos relatórios.
      expense: (Math.round(t.expense * 100) + Math.round(t.investment * 100)) / 100,
    };
  });
}

export async function CashFlow({
  userId,
  month,
  view,
  summary,
}: {
  userId: string;
  month: string;
  view: "month" | "year";
  summary: Awaited<ReturnType<typeof getHomeSummary>>;
}) {
  const year = Number(month.slice(0, 4));
  const start = view === "year" ? `${year - 4}-01` : shiftMonth(month, -5);
  const all = await getFlow(userId, { gte: monthRange(start).gte, lt: monthRange(month).lt });
  const data = series(all, month, view);
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  const cards = [
    { id: "account-balance", label: "Saldo atual", value: summary.currentBalance, color: "text-white", href: "/accounts", hint: `Previsto ${formatBRL(summary.predictedBalance)}` },
    { id: "income", label: "Receitas", value: summary.income, color: "text-emerald-400", href: `/transactions?type=INCOME&month=${month}`, hint: summary.incomePending ? `${formatBRL(summary.incomePending)} a receber` : "" },
    { id: "expense", label: "Despesas", value: summary.spent, color: "text-rose-400", href: `/transactions?type=EXPENSE&month=${month}`, hint: summary.expensePending ? `${formatBRL(summary.expensePending)} a pagar` : "" },
    { id: "cards", label: "Cartões", value: summary.cards.totalUsed, color: "text-indigo-300", href: "/cards", hint: `Disponível ${formatBRL(summary.cards.totalAvailable)}` },
  ];
  const tab = (active: boolean) =>
    cn("px-3 py-1 rounded-lg text-xs", active ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white");

  return (
    <section className="mb-6" aria-label="Fluxo de caixa">
      <MonthPicker basePath="/dashboard" month={month} />
      <div className="grid grid-cols-2 gap-3 mb-4 md:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.id}
            href={c.href}
            data-testid={`kpi-${c.id}`}
            className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 hover:border-slate-700"
          >
            <p className="text-xs text-slate-400">{c.label}</p>
            <p className={cn("text-base font-bold", c.color)}>{formatBRL(c.value)}</p>
            {c.hint && <p className="text-[11px] text-slate-400">{c.hint}</p>}
          </Link>
        ))}
      </div>

      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="font-semibold text-sm text-slate-200">Evolução Receitas x Despesas</h3>
          <div className="flex gap-1">
            <Link href={`/dashboard?month=${month}`} className={tab(view === "month")}>
              Mensal
            </Link>
            <Link href={`/dashboard?month=${month}&view=year`} className={tab(view === "year")}>
              Anual
            </Link>
          </div>
        </div>
        <div className="flex items-end gap-3 h-32" aria-hidden="true">
          {data.map((d) => (
            <div key={d.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
              <div className="flex items-end gap-1 w-full justify-center h-full">
                <div className="w-2.5 rounded-t bg-emerald-500" style={{ height: `${(d.income / max) * 100}%` }} />
                <div className="w-2.5 rounded-t bg-rose-500" style={{ height: `${(d.expense / max) * 100}%` }} />
              </div>
              <span className="text-[10px] text-slate-400">{d.label}</span>
            </div>
          ))}
        </div>
        {/* A tabela ignora a largura de 1px do sr-only; o div a impede de alargar a página. */}
        <div className="sr-only">
          <table>
            <caption>Receitas e despesas por período</caption>
            <tbody>
              {data.map((d) => (
                <tr key={d.key}>
                  <th scope="row">{d.key}</th>
                  <td>Receitas {formatBRL(d.income)}</td>
                  <td>Despesas {formatBRL(d.expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-3 mt-3 lg:grid-cols-2">
        <Donut testId="donut-expense" title="Despesas por categoria" slices={summary.expenseByCategory} />
        <Donut testId="donut-income" title="Receitas por categoria" slices={summary.incomeByCategory} />
      </div>

      <div data-testid="month-balance" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 mt-3 space-y-1 text-sm">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-slate-200">Balanço mensal</h3>
          <Link href={`/performance?month=${month}`} className="text-xs text-indigo-400 hover:underline">Meu desempenho</Link>
        </div>
        <p className="flex justify-between"><span className="text-slate-400">Receitas</span><span className="text-emerald-400">{formatBRL(summary.income)}</span></p>
        <p className="flex justify-between"><span className="text-slate-400">Despesas</span><span className="text-rose-400">{formatBRL(summary.spent)}</span></p>
        {summary.investment > 0 && (
          <p className="text-xs text-slate-400 text-right">inclui {formatBRL(summary.investment)} em investimentos</p>
        )}
        <p className="flex justify-between font-semibold"><span className="text-slate-200">Saldo do mês</span><span data-testid="kpi-balance" className="text-white">{formatBRL(summary.balance)}</span></p>
      </div>
    </section>
  );
}
