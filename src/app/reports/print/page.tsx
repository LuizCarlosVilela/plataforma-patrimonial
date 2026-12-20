import Link from "next/link";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { dateLabel, exportTotals, getExport, getExportOptions, parseExportFilters, statusLabel, typeLabel } from "@/server/queries/export";
import { PrintButton } from "./print-button";

// Fora do grupo (client): sem menu nem altura fixa, para a impressão paginar.
export default async function PrintPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const filters = parseExportFilters(await searchParams);
  const [{ items, truncated }, options] = await Promise.all([getExport(user.id, filters), getExportOptions(user.id)]);
  const sum = exportTotals(items);
  const applied = [
    `${dateLabel(filters.from)} a ${dateLabel(filters.to)}`,
    options.accounts.find((a) => a.id === filters.accountId)?.name,
    options.categories.find((c) => c.id === filters.categoryId)?.name,
    filters.type && { INCOME: "Receitas", EXPENSE: "Despesas", TRANSFER: "Transferências" }[filters.type],
    filters.status && { paid: "Pagas/recebidas", pending: "Pendentes" }[filters.status],
  ].filter(Boolean);

  return (
    <main className="min-h-screen bg-[#fff] text-[#111] p-4 md:p-8 print:p-0 text-sm">
      <style>{`@page { margin: 12mm; } @media print { body { background: #fff !important; } }`}</style>
      <div className="print:hidden flex items-center justify-between gap-2 mb-6">
        <Link href={`/reports/export?${new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][])}`} className="underline">Voltar</Link>
        <PrintButton />
      </div>
      <h1 className="text-lg font-bold">Extrato de {user.name}</h1>
      <p className="mb-1">{applied.join(" · ")}</p>
      <p className="mb-4">
        Receitas {formatBRL(sum.income)} · Despesas {formatBRL(sum.expense)} · Resultado {formatBRL(sum.balance)}
      </p>
      {truncated && <p role="alert" className="mb-2 font-bold">Lista incompleta: reduza o período.</p>}
      <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-[#111] text-left">
            {["Data", "Descrição", "Tipo", "Categoria", "Conta", "Situação"].map((h) => <th key={h} className="py-1 pr-2">{h}</th>)}
            <th className="py-1 text-right">Valor</th>
          </tr>
        </thead>
        <tbody>
          {items.map((t) => (
            <tr key={t.id} className="border-b border-[#ddd] break-inside-avoid align-top">
              <td className="py-1 pr-2 whitespace-nowrap">{dateLabel(t.date)}</td>
              <td className="py-1 pr-2 break-words">{t.description}</td>
              <td className="py-1 pr-2">{typeLabel(t)}</td>
              <td className="py-1 pr-2">{t.category?.name}</td>
              <td className="py-1 pr-2">{t.account.name}{t.transferAccount && ` → ${t.transferAccount.name}`}</td>
              <td className="py-1 pr-2">{statusLabel(t)}</td>
              <td className="py-1 text-right whitespace-nowrap">{formatBRL(t.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {!items.length && <p className="mt-4">Nenhum lançamento com esses filtros.</p>}
    </main>
  );
}
