import { getPrisma } from "@/lib/prisma";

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

  const [accounts, goals, recent] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { type: true, currentBalance: true } }),
    prisma.goal.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.transaction.findMany({
      where: { account: { userId } },
      include: { account: { select: { name: true } } },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 5,
    }),
  ]);

  let assets = 0;
  let liabilities = 0;
  for (const acc of accounts) {
    const balance = Number(acc.currentBalance);
    if (acc.type === "CREDIT_CARD") liabilities += balance;
    else assets += balance;
  }

  return {
    netWorth: assets - liabilities,
    totalAssets: assets,
    totalLiabilities: liabilities,
    accountsCount: accounts.length,
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title,
      currentAmount: Number(g.currentAmount),
      targetAmount: Number(g.targetAmount),
      targetDate: g.targetDate ? g.targetDate.toISOString() : null,
      status: g.status,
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
