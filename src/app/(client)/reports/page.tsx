import { MonthPicker } from "@/components/dashboard/month-picker";
import { classify, monthRange, parseMonth, totals } from "@/lib/finance";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getFlow, type ReportTx } from "@/server/queries/finance";
import { ExportCsv } from "./export-csv";

function group(txs: ReportTx[], flow: "income" | "expense") {
  const map = new Map<string, number>();
  for (const t of txs) {
    if (classify(t) !== flow) continue;
    const name = t.rootCategoryName ?? "Sem categoria";
    map.set(name, (map.get(name) ?? 0) + t.amount);
  }
  return [...map].sort((a, b) => b[1] - a[1]);
}

const TYPE_LABEL = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" } as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);
  const txs = await getFlow(user.id, monthRange(month));
  const sum = totals(txs);

  const rows = [
    ["Data", "Descrição", "Tipo", "Categoria", "Conta", "Valor"],
    ...txs.map((t) => [
      t.date.toLocaleDateString("pt-BR", { timeZone: "UTC" }),
      t.description,
      TYPE_LABEL[t.type],
      t.categoryName ?? "",
      t.accountName,
      t.amount.toFixed(2).replace(".", ","),
    ]),
  ];

  const sections = [
    { title: "Gastos por categoria", data: group(txs, "expense"), total: sum.expense },
    { title: "Entradas por categoria", data: group(txs, "income"), total: sum.income },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white">Relatórios</h1>
        <ExportCsv rows={rows} filename={`extrato-${month}.csv`} />
      </div>
      <MonthPicker basePath="/reports" month={month} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(
          [
            ["Entradas", sum.income],
            ["Gastos", sum.expense],
            ["Investimentos", sum.investment],
            ["Saldo", sum.balance],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="font-bold text-white">{formatBRL(value)}</p>
          </div>
        ))}
      </div>
      {sections.map((s) => (
        <section key={s.title} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="text-sm font-semibold text-slate-200">{s.title}</h2>
          {s.data.length === 0 && <p className="text-sm text-slate-400">Sem lançamentos neste mês.</p>}
          {s.data.map(([name, value]) => (
            <div key={name} data-testid="report-category">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">{name}</span>
                <span className="text-white">{formatBRL(value)}</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500" style={{ width: `${(value / (s.total || 1)) * 100}%` }} />
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
