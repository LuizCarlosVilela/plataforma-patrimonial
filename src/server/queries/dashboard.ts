import { getPrisma } from "@/lib/prisma";
import { goalProgress } from "@/lib/goal";
import { computeNetWorth } from "@/lib/net-worth";

export type DashboardGoalStatus = "IN_PROGRESS" | "COMPLETED" | "PAUSED";

export interface DashboardData {
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  accountsCount: number;
  /** Variação percentual do patrimônio no mês corrente; null sem base de comparação. */
  monthChange: number | null;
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
  }>;
}

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const prisma = getPrisma();

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

  const [accounts, items, goals, recent, monthTotals] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { type: true, currentBalance: true } }),
    prisma.patrimonyItem.findMany({ where: { userId }, select: { kind: true, value: true } }),
    prisma.goal.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { account: { select: { currentBalance: true } } },
    }),
    prisma.transaction.findMany({
      where: { account: { userId } },
      include: { account: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 5,
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { account: { userId }, date: { gte: monthStart, lt: nextMonth } },
      _sum: { amount: true },
    }),
  ]);

  const { assets, liabilities, netWorth } = computeNetWorth(accounts, items);

  const total = (type: string) => Number(monthTotals.find((t) => t.type === type)?._sum.amount ?? 0);
  const delta = total("INCOME") - total("EXPENSE");
  const previous = netWorth - delta;
  const monthChange = delta !== 0 && previous > 0 ? (delta / previous) * 100 : null;

  return {
    monthChange,
    netWorth,
    totalAssets: assets,
    totalLiabilities: liabilities,
    accountsCount: accounts.length,
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title,
      currentAmount: goalProgress(g).currentAmount,
      targetAmount: Number(g.targetAmount),
      targetDate: g.targetDate ? g.targetDate.toISOString() : null,
      status: goalProgress(g).status,
      categoryTag: g.categoryTag,
    })),
    recentTransactions: recent.map((t) => ({
      id: t.id,
      type: t.type,
      amount: Number(t.amount),
      description: t.description,
      date: t.date.toISOString(),
      accountName: t.account.name,
    })),
  };
}
