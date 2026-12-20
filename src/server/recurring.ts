import { appliedDelta } from "@/lib/balance";
import { today as currentDay } from "@/lib/finance";
import { invoiceMonthFor } from "@/lib/invoice";
import { getPrisma } from "@/lib/prisma";
import { nextMonthly } from "@/lib/recurrence";

/** Limite por carregamento, para uma regra muito antiga não travar a página. */
const MAX_PER_RUN = 24;

/** Lança as recorrências vencidas do usuário. Seguro contra execuções concorrentes. */
export async function applyDueRecurring(userId: string): Promise<void> {
  const prisma = getPrisma();
  const today = currentDay();
  const due = await prisma.recurringRule.findMany({
    where: { account: { userId, archivedAt: null }, nextDate: { lte: today } },
    include: { account: { select: { type: true, closingDay: true, dueDay: true } } },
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
        const isCard = rule.account.type === "CREDIT_CARD";
        // No cartão quem quita é o pagamento da fatura.
        const isPaid = isCard || rule.createsPaid;
        await tx.transaction.create({
          data: {
            accountId: rule.accountId,
            categoryId: rule.categoryId,
            type: rule.type,
            amount: rule.amount,
            description: rule.description,
            date,
            isPaid,
            recurringRuleId: rule.id,
            invoiceMonth: isCard ? invoiceMonthFor(date, rule.account.closingDay, rule.account.dueDay) : null,
          },
        });
        await tx.account.update({
          where: { id: rule.accountId },
          data: { currentBalance: { increment: appliedDelta(rule.account.type, rule.type, Number(rule.amount), isPaid) } },
        });
        return true;
      });
      if (!claimed) break;
      date = next;
    }
  }
}
