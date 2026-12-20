import { getPrisma } from "@/lib/prisma";
import type { FlowTx } from "@/lib/finance";
import { getPredicted } from "@/server/recurring";

export interface ReportTx extends FlowTx {
  description: string;
  accountName: string;
  categoryName: string | null;
  isPaid: boolean;
  /** Fixa que ainda vai vencer. */
  isPredicted?: boolean;
}

export interface FlowFilter {
  accountId?: string;
  /** Inclui as subcategorias. */
  categoryId?: string;
  tagId?: string;
  isPaid?: boolean;
}

/** Lançamentos do período mais as fixas previstas; `predicted: false` para períodos sem fim. */
export async function getFlow(
  userId: string,
  range: { gte: Date; lt: Date },
  { predicted = true, accountId, categoryId, tagId, isPaid }: { predicted?: boolean } & FlowFilter = {},
): Promise<ReportTx[]> {
  // Previstos são sempre pendentes.
  const upcoming = (predicted && isPaid !== true ? await getPredicted(userId, range) : []).filter(
    (p) =>
      !p.isIgnored &&
      (!accountId || p.account.id === accountId) &&
      (!categoryId || p.category?.id === categoryId || p.category?.parentId === categoryId) &&
      (!tagId || p.tagIds.includes(tagId)),
  );
  const rows = await getPrisma().transaction.findMany({
    where: {
      account: { userId },
      date: range,
      isIgnored: false,
      ...(accountId ? { accountId } : {}),
      ...(categoryId ? { category: { OR: [{ id: categoryId }, { parentId: categoryId }] } } : {}),
      ...(tagId ? { tags: { some: { tagId } } } : {}),
      ...(isPaid === undefined ? {} : { isPaid }),
    },
    include: {
      account: { select: { name: true, type: true } },
      category: { select: { id: true, name: true, parent: { select: { id: true, name: true } } } },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  const stored: ReportTx[] = rows.map((t) => ({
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
  const expected: ReportTx[] = upcoming.map((p) => ({
    isPaid: false,
    isPredicted: true,
    type: p.type,
    amount: p.amount,
    date: p.date,
    description: p.description,
    accountName: p.account.name,
    accountType: p.account.type,
    categoryId: p.category?.id ?? null,
    categoryName: p.category?.name ?? null,
    rootCategoryId: p.category?.parent?.id ?? p.category?.id ?? null,
    rootCategoryName: p.category?.parent?.name ?? p.category?.name ?? null,
  }));
  return expected.length ? [...stored, ...expected].sort((a, b) => b.date.getTime() - a.date.getTime()) : stored;
}
