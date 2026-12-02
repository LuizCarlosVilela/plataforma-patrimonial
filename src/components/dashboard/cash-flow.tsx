import Link from "next/link";
import { MonthPicker } from "./month-picker";
import { classify, monthRange, shiftMonth, totals, type FlowTx } from "@/lib/finance";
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
      expense: t.expense,
    };
  });
}

export async function CashFlow({ userId, month, view }: { userId: string; month: string; view: "month" | "year" }) {
  const year = Number(month.slice(0, 4));
  const start = view === "year" ? `${year - 4}-01` : shiftMonth(month, -5);
  const all = await getFlow(userId, { gte: monthRange(start).gte, lt: monthRange(month).lt });
  const current = all.filter((t) => t.date.toISOString().startsWith(month));
  const sum = totals(current);
  const data = series(all, month, view);
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  const byCategory = new Map<string, number>();
  for (const t of current) {
    if (classify(t) !== "expense") continue;
    const name = t.rootCategoryName ?? "Sem categoria";
    byCategory.set(name, (byCategory.get(name) ?? 0) + t.amount);
  }
  const top = [...byCategory].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const cards = [
    { id: "income", label: "Entradas", value: sum.income, color: "text-emerald-400", href: `/transactions?type=INCOME&month=${month}` },
    { id: "expense", label: "Gastos", value: sum.expense, color: "text-rose-400", href: `/transactions?type=EXPENSE&month=${month}` },
    { id: "investment", label: "Investimentos", value: sum.investment, color: "text-sky-400", href: "/reports" },
    { id: "balance", label: "Saldo", value: sum.balance, color: "text-white", href: "/reports" },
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
          </Link>
        ))}
      </div>

      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="font-semibold text-sm text-slate-200">Evolução Entradas x Saídas</h3>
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
        <table className="sr-only">
          <caption>Entradas e saídas por período</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <th scope="row">{d.key}</th>
                <td>Entradas {formatBRL(d.income)}</td>
                <td>Saídas {formatBRL(d.expense)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {top.length > 0 && (
        <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 mt-3 space-y-2">
          <h3 className="font-semibold text-sm text-slate-200">Maiores gastos do mês</h3>
          {top.map(([name, value]) => (
            <div key={name} className="flex justify-between text-sm">
              <span className="text-slate-400">{name}</span>
              <span className="text-slate-200">{formatBRL(value)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
