import Link from "next/link";
import { Bar, INVOICE_STATUS, shortDate } from "@/components/cards/limit-bar";
import { cn, formatBRL } from "@/lib/utils";
import type { getHomeSummary } from "@/server/queries/home";

type Summary = Awaited<ReturnType<typeof getHomeSummary>>;

const title = "font-semibold text-xs text-slate-400 uppercase tracking-wider";
const box = "bg-slate-900/70 border border-slate-800 rounded-xl p-4";

export function CardInvoices({ cards }: { cards: Summary["cards"]["cards"] }) {
  return (
    <section className="mb-6" data-testid="home-invoices">
      <div className="flex items-center justify-between mb-3">
        <h3 className={title}>Faturas dos cartões</h3>
        <Link href="/cards" className="text-xs text-indigo-400 hover:underline">Ver cartões</Link>
      </div>
      {cards.length === 0 && <p className={cn(box, "text-sm text-slate-400")}>Nenhum cartão cadastrado.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {cards.map((card) => (
          <div key={card.id} className={cn(box, "space-y-2")}>
            <p className="text-sm font-medium text-white truncate">{card.name}</p>
            {[...card.pending, card.current].map((invoice) => (
              <Link key={invoice.month} href={`/cards/${card.id}?month=${invoice.month}`} className="flex justify-between gap-2 text-sm">
                <span className={INVOICE_STATUS[invoice.status].color}>
                  {INVOICE_STATUS[invoice.status].label} · vence {shortDate(invoice.dueDate)}
                </span>
                <span className="text-white">{formatBRL(invoice.remaining)}</span>
              </Link>
            ))}
            <Bar percent={card.usedPercent} label={`Limite usado de ${card.name}`} />
            <p className="text-xs text-slate-400">
              {card.usedPercent}% do limite · disponível {formatBRL(card.available)} de {formatBRL(card.limit)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function BudgetSummary({ budget, month }: { budget: Summary["budget"]; month: string }) {
  const { overall, items } = budget;
  const over = overall.remaining < 0;
  return (
    <section className="mb-6" data-testid="home-budget">
      <div className="flex items-center justify-between mb-3">
        <h3 className={title}>Orçamento do mês</h3>
        <Link href={`/budgets?month=${month}`} className="text-xs text-indigo-400 hover:underline">Ver orçamentos</Link>
      </div>
      <div className={cn(box, "space-y-2")}>
        {items.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum orçamento neste mês.</p>
        ) : (
          <>
            <p className="flex justify-between gap-2 text-sm">
              <span className="text-slate-300">Gasto {formatBRL(overall.total)} de {formatBRL(overall.amount)}</span>
              <span className={over ? "text-rose-400 font-semibold" : "text-slate-200"}>
                {over ? `Excedeu ${formatBRL(-overall.remaining)}` : `Restam ${formatBRL(overall.remaining)}`}
              </span>
            </p>
            <Bar percent={overall.percentPlanned} over={over} label="Orçamento usado" />
          </>
        )}
      </div>
    </section>
  );
}
