import { MonthPicker } from "@/components/dashboard/month-picker";
import { monthRange, parseMonth, totals } from "@/lib/finance";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getFlow } from "@/server/queries/finance";
import { ExportCsv } from "./export-csv";
import Link from "next/link";
import { Donut } from "@/components/charts/donut";
import { SeriesChart } from "@/components/charts/series";
import { cn } from "@/lib/utils";
import { getCategoryReport, getMonthlySeries } from "@/server/queries/home";
import { getEntryData } from "@/server/queries/entry";
import { fieldClass } from "@/lib/form";

const TYPE_LABEL = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" } as const;

const MODES = [
  { id: "donut", label: "Rosca" },
  { id: "line", label: "Linha" },
  { id: "bar", label: "Barras" },
] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ month?: string; mode?: string; report?: string; accountId?: string; categoryId?: string; tagId?: string; paid?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const month = parseMonth(sp.month);
  const mode = MODES.find((m) => m.id === sp.mode)?.id ?? "donut";
  const report = sp.report === "income" ? "income" : "expense";
  const selected = Object.fromEntries(
    (["accountId", "categoryId", "tagId", "paid"] as const).flatMap((key) => (typeof sp[key] === "string" && sp[key] ? [[key, sp[key]]] : [])),
  ) as { accountId?: string; categoryId?: string; tagId?: string; paid?: string };
  const filter = {
    accountId: selected.accountId,
    categoryId: selected.categoryId,
    tagId: selected.tagId,
    isPaid: selected.paid === "1" ? true : selected.paid === "0" ? false : undefined,
  };
  const filtered = Object.keys(selected).length > 0;
  const [txs, options] = await Promise.all([getFlow(user.id, monthRange(month), filter), getEntryData(user.id)]);
  const sum = totals(txs);

  const rows = [
    ["Data", "Descrição", "Tipo", "Categoria", "Conta", "Valor", "Situação"],
    ...txs.map((t) => [
      t.date.toLocaleDateString("pt-BR", { timeZone: "UTC" }),
      t.isPredicted ? `${t.description} (previsto)` : t.description,
      TYPE_LABEL[t.type],
      t.categoryName ?? "",
      t.accountName,
      t.amount.toFixed(2).replace(".", ","),
      t.isPaid ? (t.type === "INCOME" ? "Recebida" : "Paga") : "Pendente",
    ]),
  ];

  const byCategory = mode === "donut" ? (await getCategoryReport(user.id, month, filter))[report] : [];
  const series = mode === "donut" ? [] : await getMonthlySeries(user.id, month, 6, filter);
  const categoryTotal = byCategory.reduce((total, c) => total + c.total, 0);
  const pill = (active: boolean) => cn("px-3 py-1.5 rounded-lg text-sm", active ? "bg-indigo-600" : "text-slate-400");
  const href = (next: { mode?: string; report?: string }) => `/reports?${new URLSearchParams({ month, mode, report, ...selected, ...next })}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white">Relatórios</h1>
        <ExportCsv rows={rows} filename={`extrato-${month}.csv`} />
      </div>
      <MonthPicker basePath="/reports" month={month} params={{ mode, report, ...selected }} />
      <details open={filtered} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
        <summary data-testid="report-filter" className="text-sm text-slate-300 cursor-pointer">Filtrar{filtered ? " (ativo)" : ""}</summary>
        {/* A chave recria os campos quando o filtro muda pela URL (limpar, voltar). */}
        <form key={JSON.stringify(selected)} action="/reports" className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3">
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="report" value={report} />
          <select name="accountId" aria-label="Filtrar por conta" defaultValue={selected.accountId ?? ""} className={fieldClass}>
            <option value="">Todas as contas e cartões</option>
            {options.accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <select name="categoryId" aria-label="Filtrar por categoria" defaultValue={selected.categoryId ?? ""} className={fieldClass}>
            <option value="">Todas as categorias</option>
            {options.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select name="tagId" aria-label="Filtrar por tag" defaultValue={selected.tagId ?? ""} className={fieldClass}>
            <option value="">Todas as tags</option>
            {options.tags.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select name="paid" aria-label="Filtrar por situação" defaultValue={selected.paid ?? ""} className={fieldClass}>
            <option value="">Pagas e pendentes</option>
            <option value="1">Pagas</option>
            <option value="0">Pendentes</option>
          </select>
          <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium">Aplicar filtro</button>
          {filtered && (
            <Link href={`/reports?${new URLSearchParams({ month, mode, report })}`} className="self-center text-center text-xs text-indigo-400 hover:underline">
              Limpar filtro
            </Link>
          )}
        </form>
      </details>
      <nav className="flex gap-1" aria-label="Tipo de gráfico">
        {MODES.map((m) => (
          <Link key={m.id} href={href({ mode: m.id })} className={pill(mode === m.id)}>{m.label}</Link>
        ))}
      </nav>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(
          [
            ["Receitas", sum.income],
            ["Despesas", (Math.round(sum.expense * 100) + Math.round(sum.investment * 100)) / 100],
            ["Investimentos (incluídos nas despesas)", sum.investment],
            ["Saldo", sum.balance],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="font-bold text-white">{formatBRL(value)}</p>
          </div>
        ))}
      </div>
      {mode === "donut" ? (
        <>
          <nav className="flex flex-wrap gap-1" aria-label="Relatório">
            <Link href={href({ report: "expense" })} className={pill(report === "expense")}>Despesas por categoria</Link>
            <Link href={href({ report: "income" })} className={pill(report === "income")}>Receitas por categoria</Link>
          </nav>
          <Donut title={report === "expense" ? "Despesas por categoria" : "Receitas por categoria"} slices={byCategory} testId="report-donut" />
          {byCategory.length > 0 && (
            <section className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
              {byCategory.map((c) => (
                <div key={c.id ?? "none"} data-testid="report-category">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="text-slate-300 truncate">{c.name}</span>
                    <span className="text-white shrink-0">{formatBRL(c.total)} · {c.percent}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: `${(c.total / (categoryTotal || 1)) * 100}%` }} />
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      ) : (
        <SeriesChart data={series} mode={mode} />
      )}
    </div>
  );
}
