type Money = { toString(): string };
export type GoalStatusValue = "IN_PROGRESS" | "COMPLETED" | "PAUSED";

/** Meta vinculada a uma conta acompanha o saldo dela; as demais usam os aportes. */
export function goalProgress(goal: {
  targetAmount: Money;
  currentAmount: Money;
  status: GoalStatusValue;
  account?: { currentBalance: Money } | null;
}): { currentAmount: number; status: GoalStatusValue } {
  if (!goal.account) return { currentAmount: Number(goal.currentAmount), status: goal.status };
  const currentAmount = Math.max(0, Number(goal.account.currentBalance));
  if (goal.status === "PAUSED") return { currentAmount, status: "PAUSED" };
  return { currentAmount, status: currentAmount >= Number(goal.targetAmount) ? "COMPLETED" : "IN_PROGRESS" };
}
