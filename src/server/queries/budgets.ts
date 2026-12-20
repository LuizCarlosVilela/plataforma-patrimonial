import { budgetProgress } from "@/lib/aggregate";
import { monthRange, totals } from "@/lib/finance";
import { getPrisma } from "@/lib/prisma";
import { getFlow } from "@/server/queries/finance";

/** Orçamentos do mês com o gasto pago e pendente. */
export async function getBudgets(userId: string, month: string) {
  const [budgets, txs] = await Promise.all([
    getPrisma().budget.findMany({
      where: { userId, month },
      include: { category: { select: { name: true, color: true, icon: true, parentId: true } } },
      orderBy: { category: { name: "asc" } },
    }),
    getFlow(userId, monthRange(month)),
  ]);
  const { items, overall } = budgetProgress(
    budgets.map((b) => ({
      id: b.id,
      categoryId: b.categoryId,
      parentId: b.category.parentId,
      name: b.category.name,
      color: b.category.color,
      icon: b.category.icon,
      amount: Number(b.amount),
    })),
    txs,
  );
  const { income } = totals(txs);
  return {
    month,
    items,
    overall,
    summary: {
      income,
      plannedExpense: overall.amount,
      plannedBalance: Math.round((income - overall.amount) * 100) / 100,
      savingsPercent: income ? Math.round(((income - overall.amount) / income) * 100) : 0,
    },
  };
}
