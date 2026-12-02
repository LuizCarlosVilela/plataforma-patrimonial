import { balanceDelta } from "@/lib/balance";
import { getPrisma } from "@/lib/prisma";
import { nextMonthly } from "@/lib/recurrence";

/** Limite por carregamento, para uma regra muito antiga não travar a página. */
const MAX_PER_RUN = 24;

/** Lança as recorrências vencidas do usuário. Seguro contra execuções concorrentes. */
export async function applyDueRecurring(userId: string): Promise<void> {
  const prisma = getPrisma();
  const today = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()));
  const due = await prisma.recurringRule.findMany({
    where: { account: { userId }, nextDate: { lte: today } },
    include: { account: { select: { type: true } } },
  });

  for (const rule of due) {
    let date = rule.nextDate;
    for (let i = 0; i < MAX_PER_RUN && date <= today; i += 1) {
      const next = nextMonthly(date, rule.anchorDay);
      const claimed = await prisma.$transaction(async (tx) => {
        // Só quem conseguir avançar a data lança a ocorrência.
        const { count } = await tx.recurringRule.updateMany({
          where: { id: rule.id, nextDate: date },
          data: { nextDate: next },
        });
        if (count === 0) return false;
        await tx.transaction.create({
          data: {
            accountId: rule.accountId,
            categoryId: rule.categoryId,
            type: rule.type,
            amount: rule.amount,
            description: rule.description,
            date,
          },
        });
        await tx.account.update({
          where: { id: rule.accountId },
          data: { currentBalance: { increment: balanceDelta(rule.account.type, rule.type, Number(rule.amount)) } },
        });
        return true;
      });
      if (!claimed) break;
      date = next;
    }
  }
}
