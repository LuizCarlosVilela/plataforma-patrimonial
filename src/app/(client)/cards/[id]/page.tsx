import Link from "next/link";
import { notFound } from "next/navigation";
import { Bar, INVOICE_STATUS, shortDate } from "@/components/cards/limit-bar";
import { PayInvoice, UndoPayment } from "@/components/cards/invoice-actions";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { NewEntryLink } from "@/components/entry/entry-provider";
import { TransactionRow } from "@/components/transactions/transaction-list";
import { monthLabel } from "@/lib/finance";
import { getPrisma } from "@/lib/prisma";
import { cn, formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getInvoice, getInvoiceHistory } from "@/server/queries/invoices";
import { getTransactions } from "@/server/queries/transactions";
import { applyDueRecurring } from "@/server/recurring";

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  await applyDueRecurring(user.id);
  const data = await getInvoice(user.id, id, (await searchParams).month);
  if (!data) notFound();
  const { card, invoice, items, payments, predicted } = data;
  const [history, all, accounts] = await Promise.all([
    getInvoiceHistory(user.id, id),
    getTransactions({ userId: user.id, accountId: id, pageSize: 5000 }),
    getPrisma().account.findMany({ where: { userId: user.id, archivedAt: null, type: { not: "CREDIT_CARD" } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const inInvoice = new Set(items.map((i) => i.id));
  const rows = all.items.filter((t) => inInvoice.has(t.id));
  const status = INVOICE_STATUS[invoice.status];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-white truncate">Fatura {card.name}</h1>
        <Link href="/cards" className="text-sm text-indigo-400 hover:underline shrink-0">Cartões</Link>
      </div>
      <MonthPicker basePath={`/cards/${card.id}`} month={invoice.month} />

      <section className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex justify-between gap-2">
          <div>
            <p className="text-xs text-slate-400">Valor da fatura</p>
            <p data-testid="invoice-total" className="text-xl font-bold text-white">{formatBRL(invoice.total)}</p>
            {invoice.credit > 0 && (
              <p data-testid="invoice-credit" className="text-xs text-slate-400">Crédito anterior {formatBRL(invoice.credit)} · falta {formatBRL(invoice.remaining)}</p>
            )}
            {invoice.paid > 0 && <p className="text-xs text-slate-400">Pago {formatBRL(invoice.paid)} · falta {formatBRL(invoice.remaining)}</p>}
          </div>
          <div className="text-right text-xs text-slate-400">
            <p data-testid="invoice-status" className={cn("text-sm font-semibold", status.color)}>{status.label}</p>
            <p>Fecha em {shortDate(invoice.closingDate)}</p>
            <p>Vence em {shortDate(invoice.dueDate)}</p>
          </div>
        </div>
        <Bar percent={card.usedPercent} label="Limite usado" />
        <p className="text-xs text-slate-400">Disponível {formatBRL(card.available)} de {formatBRL(card.limit)}</p>
        <div className="flex flex-wrap gap-2">
          {invoice.remaining > 0 && (
            <PayInvoice key={invoice.month} cardId={card.id} month={invoice.month} remaining={invoice.remaining} defaultAccountId={card.paymentAccountId} accounts={accounts} />
          )}
          {!card.archived && (
            <NewEntryLink kind="CARD" preset={{ accountId: card.id, invoiceMonth: invoice.month }} testId="invoice-add" className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-200">
              Adicionar despesa
            </NewEntryLink>
          )}
        </div>
      </section>

      {payments.length > 0 && (
        <section className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="text-sm font-semibold text-slate-200">Pagamentos</h2>
          {payments.map((p) => (
            <div key={p.id} data-testid="invoice-payment" className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-slate-300">{shortDate(p.paidAt)} · {p.accountName ?? "conta removida"}</span>
              <span className="ml-auto text-white">{formatBRL(p.amount)}</span>
              <UndoPayment paymentId={p.id} />
            </div>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-200">Lançamentos</h2>
        {rows.length === 0 && <p className="text-sm text-slate-400">Nenhum lançamento nesta fatura.</p>}
        {rows.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} />
        ))}
      </section>

      {predicted.length > 0 && (
        <section data-testid="invoice-predicted" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-1">
          <h2 className="text-sm font-semibold text-slate-200">Previstas (fixas)</h2>
          <p className="text-xs text-slate-400">Entram no valor da fatura na data de cada uma.</p>
          {predicted.map((p) => (
            <div key={p.id} className="flex justify-between gap-2 text-sm">
              <span className="text-slate-300 truncate">{shortDate(p.date)} · {p.description}</span>
              <span className="text-white shrink-0">{formatBRL(p.amount)}</span>
            </div>
          ))}
        </section>
      )}

      <section id="historico" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-1">
        <h2 className="text-sm font-semibold text-slate-200">Histórico de faturas</h2>
        {!history?.invoices.length && <p className="text-sm text-slate-400">Sem faturas ainda.</p>}
        {history?.invoices.map((i) => (
          <Link key={i.month} href={`/cards/${card.id}?month=${i.month}`} data-testid="invoice-history" className="flex items-center justify-between gap-2 py-1.5 text-sm">
            <span className="text-slate-300 capitalize">{monthLabel(i.month)}</span>
            <span className={cn("ml-auto text-xs", INVOICE_STATUS[i.status].color)}>{INVOICE_STATUS[i.status].label}</span>
            <span className="text-white">{formatBRL(i.total)}</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
