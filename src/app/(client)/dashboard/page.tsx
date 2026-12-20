import Link from "next/link";
import { cookies } from "next/headers";
import { homeCookieName, parseHomeSections } from "@/lib/home-sections";
import { ArrowUpRight, ArrowDownRight, ArrowLeftRight, Plus, ShieldCheck, Target, TrendingUp } from "lucide-react";
import { getDashboardData } from "@/server/queries/dashboard";
import { requireUser } from "@/server/auth/session";
import { NetWorthCard } from "@/components/shared/net-worth-card";
import { GoalProgressCard } from "@/components/shared/goal-progress-card";
import { formatBRL } from "@/lib/utils";
import { applyDueRecurring } from "@/server/recurring";
import { CashFlow } from "@/components/dashboard/cash-flow";
import { parseMonth } from "@/lib/finance";
import { getHomeSummary } from "@/server/queries/home";
import { BudgetSummary, CardInvoices } from "@/components/dashboard/home-blocks";
import { FavoritesBlock } from "@/components/dashboard/favorites-block";
import { EventsCalendar, MyAccounts, PendingEntries, PeriodBalances, SavingsInsight, SpendingFrequency } from "@/components/dashboard/optional-blocks";

const ORBITS = [
  { num: "01", title: "Órbita Corporativa", desc: "Gestão estratégica da empresa e separação caixa-pessoal", icon: ShieldCheck },
  { num: "02", title: "Órbita Patrimonial", desc: "Blindagem jurídica e alocação inteligente dos ativos", icon: TrendingUp },
  { num: "03", title: "Órbita Sucessória", desc: "Governança familiar e planejamento sucessório", icon: Target },
];

const sectionTitle = "font-semibold text-xs text-slate-400 uppercase tracking-wider";
const seeAll = "text-xs font-medium text-slate-400 hover:text-indigo-400 flex items-center gap-1";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; view?: string }>;
}) {
  const user = await requireUser();
  const { month, view } = await searchParams;
  await applyDueRecurring(user.id);
  const selectedMonth = parseMonth(month);
  const [data, summary] = await Promise.all([
    getDashboardData(user.id, selectedMonth),
    getHomeSummary(user.id, selectedMonth),
  ]);
  const show = parseHomeSections((await cookies()).get(homeCookieName(user.id))?.value);

  return (
    <>
      {show.has("networth") && (
        <NetWorthCard
          netWorth={data.netWorth}
          totalAssets={data.totalAssets}
          totalLiabilities={data.totalLiabilities}
          monthFlow={data.monthFlow}
          className="mb-6"
        />
      )}

      {show.has("networth") && data.ownership && (
        <p data-testid="ownership" className="-mt-3 mb-6 text-xs text-slate-400">
          Contas pessoais {formatBRL(data.ownership.personal)} · Contas da empresa {formatBRL(data.ownership.business)}
        </p>
      )}

      {data.accountsCount === 0 && (
        <div
          data-testid="dashboard-empty-accounts"
          className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 mb-6 text-sm text-slate-300"
        >
          Você ainda não tem contas.{" "}
          <Link href="/accounts" className="text-indigo-400 hover:underline">
            Cadastre sua primeira conta
          </Link>{" "}
          para acompanhar seu patrimônio.
        </div>
      )}

      {show.has("actions") && (
        <section className="grid grid-cols-2 gap-4 mb-6" aria-label="Ações rápidas">
          <Link
            href="/transactions?new=EXPENSE"
            data-testid="quick-expense"
            className="flex items-center justify-center gap-2 bg-indigo-600 shadow-gold py-3 rounded-xl font-medium text-sm active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            Nova Despesa
          </Link>
          <Link
            href="/transactions?new=INCOME"
            data-testid="quick-income"
            className="flex items-center justify-center gap-2 bg-slate-900 border border-slate-800 py-3 rounded-xl font-medium text-sm text-slate-100 active:scale-[0.98]"
          >
            <span className="text-indigo-400">+</span> Nova Receita
          </Link>
        </section>
      )}

      {show.has("goals") && (
        <section className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className={sectionTitle}>Planejamento & Metas</h3>
            <Link href="/goals" className={seeAll}>
              Ver todas <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.goals.length === 0 ? (
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-6 text-center">
                <Target className="w-12 h-12 mx-auto text-slate-600 mb-3" />
                <p className="text-slate-400 text-sm">Nenhuma meta cadastrada</p>
                <Link href="/goals" className="mt-3 inline-block text-xs text-indigo-400 hover:underline">
                  Criar primeira meta
                </Link>
              </div>
            ) : (
              data.goals.map((goal) => (
                <GoalProgressCard
                  key={goal.id}
                  id={goal.id}
                  title={goal.title}
                  currentAmount={goal.currentAmount}
                  targetAmount={goal.targetAmount}
                  targetDate={goal.targetDate}
                  status={goal.status}
                  categoryTag={goal.categoryTag}
                />
              ))
            )}
          </div>
        </section>
      )}

      {show.has("cashflow") && (
        <CashFlow userId={user.id} month={selectedMonth} view={view === "year" ? "year" : "month"} summary={summary} />
      )}

      {show.has("accounts") && <MyAccounts accounts={summary.accounts} />}

      {show.has("pending") && <PendingEntries userId={user.id} month={selectedMonth} />}

      {show.has("favorites") && <FavoritesBlock />}

      {show.has("invoices") && <CardInvoices cards={summary.cards.cards} />}

      {show.has("budget") && <BudgetSummary budget={summary.budget} month={selectedMonth} />}

      {show.has("frequency") && <SpendingFrequency userId={user.id} month={selectedMonth} />}

      {show.has("events") && <EventsCalendar userId={user.id} month={selectedMonth} />}

      {show.has("balances") && <PeriodBalances userId={user.id} month={selectedMonth} />}

      {show.has("insight") && <SavingsInsight userId={user.id} month={selectedMonth} />}

      {show.has("transactions") && (
        <section className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className={sectionTitle}>Transações do mês</h3>
            <Link href={`/transactions?month=${selectedMonth}`} className="text-xs text-indigo-400 hover:underline">
              Ver todas
            </Link>
          </div>
          <div className="space-y-2">
            {data.recentTransactions.length === 0 ? (
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-6 text-center">
                <ArrowUpRight className="w-12 h-12 mx-auto text-slate-600 mb-3" />
                <p className="text-slate-400 text-sm">Nenhuma transação neste mês</p>
                <Link href="/transactions" className="mt-3 inline-block text-xs text-indigo-400 hover:underline">
                  Registrar primeira transação
                </Link>
              </div>
            ) : (
              data.recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  data-testid="dashboard-tx"
                  className="flex items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${
                        tx.type === "INCOME"
                          ? "bg-emerald-500/20 text-emerald-400"
                          : tx.type === "EXPENSE"
                            ? "bg-rose-500/20 text-rose-500"
                            : "bg-slate-500/20 text-slate-300"
                      }`}
                    >
                      {tx.type === "INCOME" ? (
                        <ArrowDownRight className="w-5 h-5" />
                      ) : tx.type === "EXPENSE" ? (
                        <ArrowUpRight className="w-5 h-5" />
                      ) : (
                        <ArrowLeftRight className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{tx.description}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {tx.accountName} • {new Date(tx.date).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
                        {tx.isPredicted && " • Prevista (fixa)"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-semibold shrink-0 ${
                      tx.type === "INCOME" ? "text-emerald-400" : tx.type === "EXPENSE" ? "text-rose-400" : "text-slate-300"
                    }`}
                  >
                    {tx.type === "INCOME" ? "+" : tx.type === "EXPENSE" ? "-" : ""}
                    {formatBRL(tx.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {show.has("mapa") && (
        <section className="mb-6">
          <h3 className={`${sectionTitle} mb-3`}>Método MAPA — Diagnóstico Atual</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ORBITS.map(({ num, title, desc, icon: Icon }) => (
              <div key={num} className="relative overflow-hidden bg-slate-900 border border-indigo-500/25 rounded-xl p-5">
                <span className="absolute top-3 right-3 text-3xl font-bold text-indigo-400/20">{num}</span>
                <Icon className="w-5 h-5 text-indigo-400 mb-3" />
                <p className="text-sm font-semibold text-slate-100">{title}</p>
                <p className="text-xs text-slate-400 mt-1">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
