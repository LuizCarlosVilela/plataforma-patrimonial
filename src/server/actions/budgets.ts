"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { id, money, month, toResult, UserError } from "@/server/services/common";

async function run<T extends object>(work: (userId: string) => Promise<T>) {
  const user = await requireUser();
  const result = await toResult(() => work(user.id));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

const budgetSchema = z.object({ categoryId: id, month, amount: money });

/** Cria ou atualiza o orçamento da categoria no mês. */
export async function saveBudget(input: z.input<typeof budgetSchema>) {
  return run(async (userId) => {
    const data = budgetSchema.parse(input);
    const prisma = getPrisma();
    const category = await prisma.category.findFirst({
      where: { id: data.categoryId, archivedAt: null, OR: [{ userId: null }, { userId }] },
      select: { kind: true },
    });
    if (!category || category.kind === "INCOME") throw new UserError("Escolha uma categoria de despesa");
    const budget = await prisma.budget.upsert({
      where: { userId_month_categoryId: { userId, month: data.month, categoryId: data.categoryId } },
      create: { userId, ...data },
      update: { amount: data.amount },
    });
    return { id: budget.id };
  });
}

export async function deleteBudget(budgetId: string) {
  return run(async (userId) => {
    const { count } = await getPrisma().budget.deleteMany({ where: { id: id.parse(budgetId), userId } });
    if (!count) throw new UserError("Orçamento não encontrado");
    return {};
  });
}

/** Copia os orçamentos de um mês para outro, sem sobrescrever os que já existem. */
export async function copyBudgets(from: string, to: string) {
  return run(async (userId) => {
    const prisma = getPrisma();
    const source = await prisma.budget.findMany({ where: { userId, month: month.parse(from) } });
    const target = month.parse(to);
    if (!source.length) throw new UserError("Não há orçamento no mês de origem");
    const { count } = await prisma.budget.createMany({
      data: source.map((b) => ({ userId, categoryId: b.categoryId, month: target, amount: b.amount })),
      skipDuplicates: true,
    });
    return { count };
  });
}
