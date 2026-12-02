import Link from "next/link";
import { ArrowUpRight, ArrowDownRight, ArrowLeftRight, Target, Wallet, Receipt, Sparkles } from "lucide-react";
import { getDashboardData } from "@/server/queries/dashboard";
import { requireUser } from "@/server/auth/session";
import { NetWorthCard } from "@/components/shared/net-worth-card";
import { GoalProgressCard } from "@/components/shared/goal-progress-card";
import { formatBRL } from "@/lib/utils";
import { applyDueRecurring } from "@/server/recurring";
import { CashFlow } from "@/components/dashboard/cash-flow";
import { parseMonth } from "@/lib/finance";

const shortcuts = [
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/transactions", label: "Transações", icon: Receipt },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/concierge", label: "Concierge", icon: Sparkles },
] as const;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; view?: string }>;
}) {
  const user = await requireUser();
  const { month, view } = await searchParams;
  await applyDueRecurring(user.id);
  const data = await getDashboardData(user.id);

  return (
    <>
      <NetWorthCard
        netWorth={data.netWorth}
        totalAssets={data.totalAssets}
        totalLiabilities={data.totalLiabilities}
        className="mb-6"
      />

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

      <section className="grid grid-cols-2 gap-3 mb-6 md:grid-cols-4" aria-label="Atalhos">
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            data-testid={`shortcut-${href.slice(1)}`}
            className="flex items-center justify-center gap-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 active:scale-95 transition-all text-slate-200 py-3 rounded-xl font-medium text-sm"
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </Link>
        ))}
      </section>

      <CashFlow userId={user.id} month={parseMonth(month)} view={view === "year" ? "year" : "month"} />

      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm text-slate-200">Planejamento & Metas</h3>
          <Link href="/goals" className="text-xs text-indigo-400 hover:underline">
            Ver todas
          </Link>
        </div>
        <div className="space-y-3">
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

      <section className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm text-slate-200">Transações Recentes</h3>
          <Link href="/transactions" className="text-xs text-indigo-400 hover:underline">
            Ver todas
          </Link>
        </div>
        <div className="space-y-2">
          {data.recentTransactions.length === 0 ? (
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-6 text-center">
              <ArrowUpRight className="w-12 h-12 mx-auto text-slate-600 mb-3" />
              <p className="text-slate-400 text-sm">Nenhuma transação recente</p>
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
    </>
  );
}
