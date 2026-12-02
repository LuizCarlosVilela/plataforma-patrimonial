import { getPrisma } from "@/lib/prisma";
import { goalProgress } from "@/lib/goal";
import { computeNetWorth } from "@/lib/net-worth";

export type DashboardGoalStatus = "IN_PROGRESS" | "COMPLETED" | "PAUSED";

export interface DashboardData {
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  accountsCount: number;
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

  const [accounts, items, goals, recent] = await Promise.all([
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
  ]);

  const { assets, liabilities, netWorth } = computeNetWorth(accounts, items);

  return {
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
