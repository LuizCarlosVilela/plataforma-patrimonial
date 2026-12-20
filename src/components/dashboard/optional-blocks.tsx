import Link from "next/link";
import { EditEntryButton } from "@/components/entry/edit-entry-button";
import { classify, monthRange, today } from "@/lib/finance";
import { cn, formatBRL } from "@/lib/utils";
import { getFlow } from "@/server/queries/finance";
import { getCalendar, getMonthlySeries, getPerformance, type getHomeSummary } from "@/server/queries/home";
import { getTransactions } from "@/server/queries/transactions";

const title = "font-semibold text-xs text-slate-400 uppercase tracking-wider";
const box = "bg-slate-900/70 border border-slate-800 rounded-xl p-4";

const shortDay = (date: string) => new Date(date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const cents = (v: number) => Math.round(v * 100);

function Block({ name, testId, href, action, children }: { name: string; testId: string; href?: string; action?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6" data-testid={testId}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className={title}>{name}</h3>
        {href && <Link href={href} className="text-xs text-indigo-400 hover:underline shrink-0">{action}</Link>}
      </div>
      {children}
    </section>
  );
}

export function MyAccounts({ accounts }: { accounts: Awaited<ReturnType<typeof getHomeSummary>>["accounts"] }) {
  return (
    <Block name="Minhas contas" testId="home-accounts" href="/accounts" action="Ver contas">
      {accounts.length === 0 ? (
        <p className={cn(box, "text-sm text-slate-400")}>Nenhuma conta cadastrada.</p>
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          {accounts.map((a) => (
            <Link key={a.id} href={`/transactions?accountId=${a.id}`} className={cn(box, "flex items-center justify-between gap-3 p-3 hover:border-slate-700")}>
              <span className="text-sm text-white truncate">{a.name}</span>
              <span className="text-right shrink-0">
                <span className="block text-sm font-semibold text-white">{formatBRL(a.currentBalance)}</span>
                <span className="block text-[11px] text-slate-400">Previsto {formatBRL(a.predictedBalance)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </Block>
  );
}

/** Tudo o que falta pagar ou receber até o fim do mês escolhido, inclusive os atrasados. */
export async function PendingEntries({ userId, month }: { userId: string; month: string }) {
  const until = new Date(monthRange(month).lt.getTime() - 86_400_000).toISOString().slice(0, 10);
  const { items } = await getTransactions({ userId, isPaid: false, to: until, pageSize: 1000 });
  const todayIso = today().toISOString().slice(0, 10);
  // Do mais antigo para o mais novo: os atrasados aparecem primeiro.
  const list = [...items].reverse();
  return (
    <Block name="Lançamentos pendentes" testId="home-pending" href="/transactions?paid=0&month=all" action="Ver pendentes">
      {list.length === 0 ? (
        <p className={cn(box, "text-sm text-slate-400")}>Nada pendente até o fim do mês.</p>
      ) : (
        <div className="space-y-2">
          {list.slice(0, 5).map((t) => (
            <div key={t.id} data-testid="home-pending-item" className={cn(box, "flex items-center gap-2 p-3")}>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white truncate">{t.description}</p>
                <p className="text-xs text-slate-400 truncate">
                  {shortDay(t.date)} · {t.account.name}
                  {t.date.slice(0, 10) < todayIso && <span className="text-rose-400"> · atrasado</span>}
                  {t.isPredicted && " · prevista"}
                </p>
              </div>
              <span className={cn("text-sm font-semibold shrink-0", t.type === "INCOME" ? "text-emerald-400" : t.type === "EXPENSE" ? "text-rose-400" : "text-slate-300")}>
                {formatBRL(t.amount)}
              </span>
              {!t.isPredicted && <EditEntryButton tx={t} />}
            </div>
          ))}
          {list.length > 5 && <p className="text-xs text-slate-400">E mais {list.length - 5}.</p>}
        </div>
      )}
    </Block>
  );
}

/** Em quantos dias do mês houve gasto, com uma barra por dia. */
export async function SpendingFrequency({ userId, month }: { userId: string; month: string }) {
  const todayIso = today().toISOString().slice(0, 10);
  const txs = (await getFlow(userId, monthRange(month), { predicted: false })).filter((t) => {
    const flow = classify(t);
    return (flow === "expense" || flow === "investment") && t.date.toISOString().slice(0, 10) <= todayIso;
  });
  const { gte, lt } = monthRange(month);
  const days = Array.from({ length: Math.round((lt.getTime() - gte.getTime()) / 86_400_000) }, () => 0);
  for (const t of txs) days[t.date.getUTCDate() - 1] += cents(t.amount);
  const max = Math.max(1, ...days);
  const active = days.filter(Boolean).length;
  const total = days.reduce((s, v) => s + v, 0) / 100;
  return (
    <Block name="Frequência de gastos" testId="home-frequency">
      <div className={cn(box, "space-y-3")}>
        <p className="text-sm text-slate-300">
          {active === 0
            ? "Nenhum gasto neste mês."
            : `${txs.length} ${txs.length === 1 ? "gasto" : "gastos"} em ${active} ${active === 1 ? "dia" : "dias"} · média de ${formatBRL(total / active)} por dia com gasto`}
        </p>
        <div className="flex items-end gap-px h-16" aria-hidden="true">
          {days.map((value, i) => (
            <div key={i} className={cn("flex-1 rounded-t", value ? "bg-rose-500" : "bg-slate-800")} style={{ height: value ? `${Math.max(6, (value / max) * 100)}%` : "2px" }} />
          ))}
        </div>
        <p className="flex justify-between text-[10px] text-slate-400" aria-hidden="true">
          <span>dia 1</span>
          <span>dia {days.length}</span>
        </p>
      </div>
    </Block>
  );
}

/** Próximos dias com lançamentos no mês (no mês atual, a partir de hoje). */
export async function EventsCalendar({ userId, month }: { userId: string; month: string }) {
  const todayIso = today().toISOString().slice(0, 10);
  const days = (await getCalendar(userId, month)).filter((d) => !todayIso.startsWith(month) || d.date >= todayIso).slice(0, 5);
  return (
    <Block name="Calendário de eventos" testId="home-events" href={`/calendar?month=${month}`} action="Abrir calendário">
      {days.length === 0 ? (
        <p className={cn(box, "text-sm text-slate-400")}>Nenhum evento à frente neste mês.</p>
      ) : (
        <div className={cn(box, "divide-y divide-slate-800 py-1")}>
          {days.map((d) => (
            <Link key={d.date} href={`/calendar?month=${month}&day=${d.date}`} className="flex items-center gap-3 py-2 text-sm">
              <span className="text-indigo-400 font-semibold shrink-0">{shortDay(d.date)}</span>
              <span className="min-w-0 flex-1 truncate text-slate-300">{d.items.map((i) => i.description).join(", ")}</span>
              {d.pendingCount > 0 && <span className="text-xs text-slate-400 shrink-0">{d.pendingCount} pend.</span>}
            </Link>
          ))}
        </div>
      )}
    </Block>
  );
}

export async function PeriodBalances({ userId, month }: { userId: string; month: string }) {
  const series = await getMonthlySeries(userId, month, 6);
  const sum = (values: number[]) => values.reduce((s, v) => s + cents(v), 0) / 100;
  const periods = [
    { name: "Trimestral", months: series.slice(-3) },
    { name: "Semestral", months: series },
  ].map(({ name, months }) => {
    const income = sum(months.map((m) => m.income));
    const spent = sum(months.map((m) => m.spent));
    return { name, income, spent, balance: sum([income, -spent]) };
  });
  return (
    <Block name="Balanço trimestral e semestral" testId="home-balances" href={`/reports?month=${month}&mode=bar`} action="Ver relatório">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {periods.map((p) => (
          <div key={p.name} className={cn(box, "space-y-1 text-sm")}>
            <p className="font-semibold text-slate-200">{p.name}</p>
            <p className="flex justify-between gap-2"><span className="text-slate-400">Receitas</span><span className="text-emerald-400">{formatBRL(p.income)}</span></p>
            <p className="flex justify-between gap-2"><span className="text-slate-400">Despesas</span><span className="text-rose-400">{formatBRL(p.spent)}</span></p>
            <p className="flex justify-between gap-2 font-semibold"><span className="text-slate-200">Saldo</span><span className="text-white">{formatBRL(p.balance)}</span></p>
          </div>
        ))}
      </div>
    </Block>
  );
}

export async function SavingsInsight({ userId, month }: { userId: string; month: string }) {
  const { current, previous, savedPercent, balanceDifference, biggestExpense } = await getPerformance(userId, month);
  // Como em "Meu desempenho": investimentos contam como economia.
  const saved = (cents(current.income) - cents(current.expense)) / 100;
  const text = !current.income
    ? "Sem receitas neste mês: registre-as para ver quanto você economizou."
    : saved >= 0
      ? `Você economizou ${formatBRL(saved)}, ${savedPercent}% das receitas.`
      : `As despesas passaram das receitas em ${formatBRL(-saved)}.`;
  return (
    <Block name="Percepções sobre a economia do mês" testId="home-insight" href={`/performance?month=${month}`} action="Meu desempenho">
      <div className={cn(box, "space-y-1 text-sm text-slate-300")}>
        <p>{text}</p>
        {(previous.income > 0 || previous.spent > 0) && (
          <p>Seu saldo está {formatBRL(Math.abs(balanceDifference))} {balanceDifference >= 0 ? "melhor" : "pior"} que o do mês anterior.</p>
        )}
        {biggestExpense && <p>Maior gasto: {biggestExpense.description} ({formatBRL(biggestExpense.amount)}).</p>}
      </div>
    </Block>
  );
}
