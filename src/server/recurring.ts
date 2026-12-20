import { appliedDelta } from "@/lib/balance";
import { today as currentDay } from "@/lib/finance";
import { invoiceMonthFor } from "@/lib/invoice";
import { getPrisma } from "@/lib/prisma";
import { nextMonthly, upcomingDates } from "@/lib/recurrence";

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
            notes: rule.notes,
            isIgnored: rule.isIgnored,
            tags: {
              create: (await tx.tag.findMany({ where: { id: { in: rule.tagIds }, userId }, select: { id: true } })).map((t) => ({
                tagId: t.id,
              })),
            },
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

/**
 * Lançamentos fixos que ainda vão vencer, dentro de [gte, lt). Não são gravados: contam como
 * pendentes nos totais previstos e viram lançamento de verdade no vencimento.
 */
export async function getPredicted(userId: string, range: { gte?: Date; lt: Date }) {
  const rules = await getPrisma().recurringRule.findMany({
    where: { account: { userId, archivedAt: null }, nextDate: { lt: range.lt } },
    include: {
      account: { select: { id: true, name: true, type: true, color: true, closingDay: true, dueDay: true } },
      category: {
        select: { id: true, name: true, color: true, icon: true, parentId: true, parent: { select: { id: true, name: true } } },
      },
    },
  });
  return rules.flatMap((rule) =>
    upcomingDates(rule.nextDate, rule.anchorDay, range).map((date) => ({
      id: `rule:${rule.id}:${date.toISOString().slice(0, 10)}`,
      ruleId: rule.id,
      date,
      type: rule.type,
      amount: Number(rule.amount),
      description: rule.description,
      notes: rule.notes,
      isIgnored: rule.isIgnored,
      tagIds: rule.tagIds,
      account: rule.account,
      category: rule.category,
      invoiceMonth: rule.account.type === "CREDIT_CARD" ? invoiceMonthFor(date, rule.account.closingDay, rule.account.dueDay) : null,
    })),
  );
}
