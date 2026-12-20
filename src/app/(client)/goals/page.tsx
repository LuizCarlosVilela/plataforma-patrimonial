import { requireUser } from "@/server/auth/session";
import { getPrisma } from "@/lib/prisma";
import { GoalsManager } from "@/components/goals/goals-manager";
import { listGoals } from "@/server/actions/goals";
import { parseMonth, shiftMonth } from "@/lib/finance";
import { getMonthlySeries } from "@/server/queries/home";

export default async function GoalsPage() {
  const user = await requireUser();
  const [goals, accounts, series] = await Promise.all([
    listGoals(),
    getPrisma().account.findMany({
      where: { userId: user.id, type: { not: "CREDIT_CARD" }, archivedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    // Os três meses fechados, para sugerir a reserva de emergência.
    getMonthlySeries(user.id, shiftMonth(parseMonth(undefined), -1), 3),
  ]);
  const spent = series.map((m) => m.spent).filter((v) => v > 0);
  const monthlyExpense = spent.length ? spent.reduce((s, v) => s + v, 0) / spent.length : 0;

  return <GoalsManager initialGoals={goals} accounts={accounts} monthlyExpense={monthlyExpense} />;
}
