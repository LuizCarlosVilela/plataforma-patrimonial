import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { GoalsManager } from "@/components/goals/goals-manager";
import type { GoalDTO } from "@/server/actions/goals";

export default async function GoalsPage() {
  const user = await requireUser();
  const rows = await getPrisma().goal.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const goals: GoalDTO[] = rows.map((g) => ({
    id: g.id,
    title: g.title,
    targetAmount: Number(g.targetAmount.toString()),
    currentAmount: Number(g.currentAmount.toString()),
    targetDate: g.targetDate ? g.targetDate.toISOString().slice(0, 10) : null,
    status: g.status,
  }));

  return <GoalsManager initialGoals={goals} />;
}
