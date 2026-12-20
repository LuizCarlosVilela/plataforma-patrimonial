import Link from "next/link";
import { Bar, INVOICE_STATUS, shortDate } from "@/components/cards/limit-bar";
import { ArchiveButton, PayInvoice } from "@/components/cards/invoice-actions";
import { getPrisma } from "@/lib/prisma";
import { cn, formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getCardsOverview } from "@/server/queries/invoices";
import { applyDueRecurring } from "@/server/recurring";
import { monthLabel, today } from "@/lib/finance";

export default async function CardsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await requireUser();
  const closed = (await searchParams).view === "closed";
  await applyDueRecurring(user.id);
  const prisma = getPrisma();
  const [overview, accounts, archived] = await Promise.all([
    getCardsOverview(user.id),
    prisma.account.findMany({ where: { userId: user.id, archivedAt: null, type: { not: "CREDIT_CARD" } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.account.findMany({ where: { userId: user.id, archivedAt: { not: null }, type: "CREDIT_CARD" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const unpaid = overview.cards.flatMap((c) => [c.current, ...c.pending]).filter((i) => i.remaining > 0);
  const nextDue = unpaid.filter((i) => i.dueDate >= today()).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
  const overdue = unpaid.filter((i) => i.status === "OVERDUE");
  const overdueTotal = overdue.reduce((s, i) => s + Math.round(i.remaining * 100), 0) / 100;
  const tab = (active: boolean) => cn("px-3 py-1.5 rounded-lg text-sm", active ? "bg-indigo-600" : "text-slate-400");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white">Cartões</h1>
        <Link href="/accounts?new=card" className="text-sm text-indigo-400 hover:underline">Novo cartão</Link>
      </div>

      {overdue.length > 0 && (
        <p data-testid="cards-overdue" role="status" className="text-sm text-rose-400">
          {overdue.length === 1 ? "1 fatura vencida" : `${overdue.length} faturas vencidas`}: {formatBRL(overdueTotal)}.{" "}
          <Link href="/cards?view=closed" className="underline">Ver faturas fechadas</Link>
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {[
          ["Próximo vencimento", nextDue ? shortDate(nextDue.dueDate) : "—"],
          ["Limite disponível", formatBRL(overview.totalAvailable)],
          [closed ? "Total em faturas fechadas" : "Total em faturas abertas", formatBRL(closed ? overview.totalClosed : overview.totalOpen)],
        ].map(([label, value]) => (
          <div key={label} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="font-bold text-white">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-1">
        <Link href="/cards" className={tab(!closed)}>Faturas abertas</Link>
        <Link href="/cards?view=closed" className={tab(closed)}>Faturas fechadas</Link>
      </div>

      {overview.cards.length === 0 && <p className="text-sm text-slate-400">Nenhum cartão ativo. Cadastre um em Contas.</p>}
      {closed && overview.cards.length > 0 && overview.cards.every((c) => c.pending.length === 0) && (
        <p className="text-sm text-slate-400">Nenhuma fatura fechada a pagar.</p>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        {overview.cards.flatMap((card) =>
          (closed ? card.pending : [card.current]).map((invoice) => (
            <article key={`${card.id}-${invoice.month}`} data-testid="card-item" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{card.name}</p>
                  <p className="text-xs text-slate-400 capitalize">{monthLabel(invoice.month)}</p>
                </div>
                <div className="text-right">
                  <p data-testid="card-invoice-total" className="font-bold text-white">{formatBRL(invoice.remaining)}</p>
                  <p className={cn("text-xs", INVOICE_STATUS[invoice.status].color)}>{INVOICE_STATUS[invoice.status].label} · {invoice.status === "OVERDUE" ? "venceu" : "vence"} {shortDate(invoice.dueDate)}</p>
                </div>
              </div>
              <div>
                <Bar percent={card.usedPercent} label={`Limite usado de ${card.name}`} />
                <p className="flex justify-between text-xs text-slate-400 mt-1">
                  <span>{card.usedPercent}% de {formatBRL(card.limit)}</span>
                  <span>Disponível {formatBRL(card.available)}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {invoice.remaining > 0 && (
                  <PayInvoice cardId={card.id} month={invoice.month} remaining={invoice.remaining} defaultAccountId={card.paymentAccountId} accounts={accounts} />
                )}
                <Link href={`/cards/${card.id}?month=${invoice.month}`} className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200">Ver fatura</Link>
                <Link href={`/cards/${card.id}#historico`} className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200">Histórico</Link>
                <Link href={`/accounts?edit=${card.id}`} className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200">Editar</Link>
                <ArchiveButton id={card.id} name={card.name} archived={false} />
              </div>
            </article>
          )),
        )}
      </div>

      {archived.length > 0 && (
        <details className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          <summary className="text-sm text-slate-300 cursor-pointer">Cartões arquivados ({archived.length})</summary>
          {archived.map((c) => (
            <div key={c.id} data-testid="card-archived" className="flex items-center justify-between gap-2 pt-2 text-sm">
              <Link href={`/cards/${c.id}`} className="text-slate-300 truncate">{c.name}</Link>
              <ArchiveButton id={c.id} name={c.name} archived />
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
