import type { EntryData } from "@/components/entry/types";
import { getPrisma } from "@/lib/prisma";

/** Listas usadas pelo formulário de lançamento (só o que não está arquivado). */
export async function getEntryData(userId: string): Promise<EntryData> {
  const prisma = getPrisma();
  const [accounts, categories, tags] = await Promise.all([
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
  ]);
  return { accounts, categories, tags };
}
