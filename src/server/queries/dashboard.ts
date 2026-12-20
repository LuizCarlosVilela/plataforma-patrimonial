import { getPrisma } from "@/lib/prisma";
import { goalProgress } from "@/lib/goal";
import { monthRange, parseMonth, totals } from "@/lib/finance";
import { getFlow } from "@/server/queries/finance";
import { computeNetWorth } from "@/lib/net-worth";
import { getPredicted } from "@/server/recurring";

export type DashboardGoalStatus = "IN_PROGRESS" | "COMPLETED" | "PAUSED";

export interface DashboardData {
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  accountsCount: number;
  /** Saldo das contas por dono; null quando não há conta da empresa. */
  ownership: { personal: number; business: number } | null;
  /** Receitas menos despesas do mês corrente; null sem movimento. */
  monthFlow: number | null;
  goals: Array<{
    id: string;
    title: string;
    currentAmount: number;
    targetAmount: number;
    targetDate: string | null;
    status: DashboardGoalStatus;
    categoryTag: string | null;
  }>;
  recentTransactions: Array<{
    id: string;
    type: "INCOME" | "EXPENSE" | "TRANSFER";
    amount: number;
    description: string;
    date: string;
    accountName: string;
    /** Fixa que ainda vai vencer. */
    isPredicted: boolean;
  }>;
}

export async function getDashboardData(userId: string, month: string): Promise<DashboardData> {
  const prisma = getPrisma();

  const [accounts, items, goals, recent, monthTotals, upcoming] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { type: true, currentBalance: true, isBusiness: true } }),
    prisma.patrimonyItem.findMany({ where: { userId }, select: { kind: true, value: true } }),
    prisma.goal.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { account: { select: { currentBalance: true } } },
    }),
    prisma.transaction.findMany({
      where: { account: { userId }, date: monthRange(month), isIgnored: false },
      include: { account: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 5,
    }),
    getFlow(userId, monthRange(parseMonth(undefined))),
    getPredicted(userId, monthRange(month)),
  ]);

  const { assets, liabilities, netWorth } = computeNetWorth(accounts, items);

  const delta = totals(monthTotals).balance;

  return {
    monthFlow: delta === 0 ? null : delta,
    netWorth,
    totalAssets: assets,
    totalLiabilities: liabilities,
    accountsCount: accounts.length,
    ownership: accounts.some((a) => a.isBusiness)
      ? {
          personal: computeNetWorth(accounts.filter((a) => !a.isBusiness), []).netWorth,
          business: computeNetWorth(accounts.filter((a) => a.isBusiness), []).netWorth,
        }
      : null,
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title,
      currentAmount: goalProgress(g).currentAmount,
      targetAmount: Number(g.targetAmount),
      targetDate: g.targetDate ? g.targetDate.toISOString() : null,
      status: goalProgress(g).status,
      categoryTag: g.categoryTag,
    })),
    // Lançadas e fixas previstas do mês, as mais novas primeiro.
    recentTransactions: [
      ...recent.map((t) => ({ ...t, accountName: t.account.name, isPredicted: false })),
      ...upcoming.filter((p) => !p.isIgnored).map((p) => ({ ...p, accountName: p.account.name, isPredicted: true })),
    ]
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        type: t.type,
        amount: Number(t.amount),
        description: t.description,
        date: t.date.toISOString(),
        accountName: t.accountName,
        isPredicted: t.isPredicted,
      })),
  };
}
