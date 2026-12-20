import type { EntryFavorite } from "@/components/entry/types";
import { getPrisma } from "@/lib/prisma";

/** Lançamentos favoritos do usuário (sem os de contas arquivadas), em ordem alfabética. */
export async function getFavorites(userId: string): Promise<EntryFavorite[]> {
  const rows = await getPrisma().transaction.findMany({
    where: { isFavorite: true, account: { userId, archivedAt: null } },
    include: { account: { select: { type: true, name: true } }, tags: { select: { tagId: true } } },
    orderBy: [{ description: "asc" }, { date: "desc" }],
  });
  return rows.map((t) => ({
    id: t.id,
    kind: t.type === "TRANSFER" ? "TRANSFER" : t.account.type === "CREDIT_CARD" ? "CARD" : t.type,
    description: t.description,
    amount: Number(t.amount),
    accountId: t.accountId,
    accountName: t.account.name,
    destinationId: t.transferAccountId,
    categoryId: t.categoryId,
    tagIds: t.tags.map((tag) => tag.tagId),
    notes: t.notes,
    isIgnored: t.isIgnored,
  }));
}
