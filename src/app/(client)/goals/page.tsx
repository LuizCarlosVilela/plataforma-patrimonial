import { requireUser } from "@/server/auth/session";
import { getPrisma } from "@/lib/prisma";
import { GoalsManager } from "@/components/goals/goals-manager";
import { listGoals } from "@/server/actions/goals";

export default async function GoalsPage() {
  const user = await requireUser();
  const [goals, accounts] = await Promise.all([
    listGoals(),
    getPrisma().account.findMany({
      where: { userId: user.id, type: { not: "CREDIT_CARD" }, archivedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return <GoalsManager initialGoals={goals} accounts={accounts} />;
}
