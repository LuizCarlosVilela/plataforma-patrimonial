import { getPrisma } from "@/lib/prisma";
import type { FlowTx } from "@/lib/finance";

export interface ReportTx extends FlowTx {
  description: string;
  accountName: string;
  categoryName: string | null;
  isPaid: boolean;
}

export async function getFlow(userId: string, range: { gte: Date; lt: Date }): Promise<ReportTx[]> {
  const rows = await getPrisma().transaction.findMany({
    where: { account: { userId }, date: range, isIgnored: false },
    include: {
      account: { select: { name: true, type: true } },
      category: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map((t) => ({
    isPaid: t.isPaid,
    type: t.type,
    amount: Number(t.amount),
    date: t.date,
    description: t.description,
    accountName: t.account.name,
    accountType: t.account.type,
    categoryId: t.category?.id ?? null,
    categoryName: t.category?.name ?? null,
    rootCategoryId: t.category?.parent?.id ?? t.category?.id ?? null,
    rootCategoryName: t.category?.parent?.name ?? t.category?.name ?? null,
  }));
}
