"use server";

import { getPrisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { balanceDelta } from "@/lib/balance";
import { nextMonthly } from "@/lib/recurrence";

const createTransactionSchema = z.object({
  accountId: z.string().min(1),
  categoryId: z.string().min(1).optional(),
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER"]),
  amount: z.number().positive(),
  description: z.string().min(1).max(255),
  date: z.string().datetime(),
  notes: z.string().optional(),
  repeatMonthly: z.boolean().optional(),
});

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/accounts");
}

export async function createTransaction(data: z.infer<typeof createTransactionSchema>) {
  const user = await requireUser();
  const validated = createTransactionSchema.parse(data);
  const prisma = getPrisma();

  const account = await prisma.account.findFirst({
    where: { id: validated.accountId, userId: user.id },
  });
  if (!account) {
    throw new Error("Conta não encontrada");
  }

  if (validated.categoryId) {
    const category = await prisma.category.findFirst({
      where: {
        id: validated.categoryId,
        OR: [{ userId: null }, { userId: user.id }],
      },
      select: { id: true },
    });
    if (!category) {
      throw new Error("Categoria inválida");
    }
  }

  const delta = balanceDelta(account.type, validated.type, validated.amount);

  const transaction = await prisma.$transaction(async (tx) => {
    const created = await tx.transaction.create({
      data: {
        accountId: validated.accountId,
        categoryId: validated.categoryId,
        type: validated.type,
        amount: validated.amount,
        description: validated.description,
        date: new Date(validated.date),
        notes: validated.notes,
      },
    });
    if (delta !== 0) {
      await tx.account.update({
        where: { id: validated.accountId },
        data: { currentBalance: { increment: delta } },
      });
    }
    if (validated.repeatMonthly) {
      const date = new Date(validated.date);
      await tx.recurringRule.create({
        data: {
          accountId: validated.accountId,
          categoryId: validated.categoryId,
          type: validated.type,
          amount: validated.amount,
          description: validated.description,
          anchorDay: date.getUTCDate(),
          nextDate: nextMonthly(date, date.getUTCDate()),
        },
      });
    }
    return created;
  });

  revalidateAll();

  return { id: transaction.id };
}

export async function deleteTransaction(id: string) {
  const user = await requireUser();
  const prisma = getPrisma();

  const transaction = await prisma.transaction.findFirst({
    where: { id, account: { userId: user.id } },
    include: { account: { select: { id: true, type: true } } },
  });
  if (!transaction) {
    throw new Error("Transação não encontrada");
  }

  const delta = -balanceDelta(transaction.account.type, transaction.type, Number(transaction.amount));

  await prisma.$transaction(async (tx) => {
    await tx.transaction.delete({ where: { id } });
    if (delta !== 0) {
      await tx.account.update({
        where: { id: transaction.accountId },
        data: { currentBalance: { increment: delta } },
      });
    }
  });

  revalidateAll();
}
