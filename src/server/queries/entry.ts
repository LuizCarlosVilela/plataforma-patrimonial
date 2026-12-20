import type { EntryData } from "@/components/entry/types";
import { sortByOrder } from "@/lib/category";
import { getPrisma } from "@/lib/prisma";
import { getFavorites } from "@/server/queries/favorites";

/** Listas usadas pelo formulário de lançamento (só o que não está arquivado). */
export async function getEntryData(userId: string): Promise<EntryData> {
  const prisma = getPrisma();
  const [accounts, categories, tags, favorites, user] = await Promise.all([
    prisma.account.findMany({
      where: { userId, archivedAt: null },
      select: { id: true, name: true, type: true, closingDay: true, dueDay: true },
      orderBy: { name: "asc" },
    }),
    prisma.category.findMany({
      where: { archivedAt: null, OR: [{ userId: null }, { userId }] },
      select: { id: true, name: true, parentId: true, kind: true },
      orderBy: { name: "asc" },
    }),
    prisma.tag.findMany({ where: { userId }, select: { id: true, name: true, color: true }, orderBy: { name: "asc" } }),
    getFavorites(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { categoryOrder: true } }),
  ]);
  return { accounts, categories: sortByOrder(categories, user?.categoryOrder ?? []), tags, favorites };
}
