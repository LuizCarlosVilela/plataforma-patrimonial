import Link from "next/link";
import { fieldClass } from "@/lib/form";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { exportTotals, getExport, getExportOptions, parseExportFilters } from "@/server/queries/export";

export default async function ExportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const filters = parseExportFilters(await searchParams);
  const [{ items, truncated }, options] = await Promise.all([getExport(user.id, filters), getExportOptions(user.id)]);
  const sum = exportTotals(items);
  const button = "px-4 py-2 rounded-xl text-sm font-medium";
  const label = "block text-sm text-slate-300";

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white">Exportar</h1>
        <Link href="/reports" className="text-sm text-indigo-400 hover:underline">Relatórios</Link>
      </div>
      {/* GET puro: cada botão leva os mesmos filtros para a prévia, o CSV ou a página de impressão. */}
      <form key={JSON.stringify(filters)} action="/reports/export" className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-4">
        <label className={label}>De<input type="date" name="from" defaultValue={filters.from} className={fieldClass} /></label>
        <label className={label}>Até<input type="date" name="to" defaultValue={filters.to} className={fieldClass} /></label>
        <label className={label}>
          Conta ou cartão
          <select name="accountId" defaultValue={filters.accountId ?? ""} className={fieldClass}>
            <option value="">Todas</option>
            {options.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label className={label}>
          Categoria
          <select name="categoryId" defaultValue={filters.categoryId ?? ""} className={fieldClass}>
            <option value="">Todas</option>
            {options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={label}>
          Tipo
          <select name="type" defaultValue={filters.type ?? ""} className={fieldClass}>
            <option value="">Todos</option>
            <option value="INCOME">Receitas</option>
            <option value="EXPENSE">Despesas</option>
            <option value="TRANSFER">Transferências</option>
          </select>
        </label>
        <label className={label}>
          Situação
          <select name="status" defaultValue={filters.status ?? ""} className={fieldClass}>
            <option value="">Todas</option>
            <option value="paid">Pagas/recebidas</option>
            <option value="pending">Pendentes</option>
          </select>
        </label>
        <div className="sm:col-span-2 flex flex-wrap gap-2">
          <button type="submit" className={`${button} border border-slate-700 text-slate-200`}>Aplicar filtros</button>
          <button type="submit" formAction="/reports/export/csv" className={`${button} bg-indigo-600 hover:bg-indigo-500`}>Baixar CSV (Excel)</button>
          <button type="submit" formAction="/reports/print" className={`${button} bg-indigo-600 hover:bg-indigo-500`}>Versão para PDF</button>
        </div>
      </form>
      <p data-testid="export-summary" className="text-sm text-slate-400">
        {items.length} lançamento(s) · receitas {formatBRL(sum.income)} · despesas {formatBRL(sum.expense)}
      </p>
      {truncated && <p role="alert" className="text-sm text-rose-400">Há mais lançamentos que o limite de uma exportação; reduza o período.</p>}
    </div>
  );
}
