import { getPrisma } from "@/lib/prisma";
import { getPredicted } from "@/server/recurring";
import type { Prisma } from "@prisma/client";

export type TransactionTypeFilter = "INCOME" | "EXPENSE" | "TRANSFER";

export interface TransactionItem {
  id: string;
  type: TransactionTypeFilter;
  amount: number;
  description: string;
  date: string;
  notes: string | null;
  account: { id: string; name: string; type: string; color: string | null };
  category: { name: string; icon: string | null; color: string | null } | null;
  categoryId: string | null;
  transferAccount: { id: string; name: string } | null;
  isPaid: boolean;
  isIgnored: boolean;
  isFavorite: boolean;
  invoiceMonth: string | null;
  installmentGroupId: string | null;
  installmentNumber: number | null;
  installmentTotal: number | null;
  recurringRuleId: string | null;
  /** Fixa que ainda vai vencer: só leitura. */
  isPredicted: boolean;
  tags: { id: string; name: string; color: string | null }[];
}

export interface GetTransactionsParams {
  userId: string;
  type?: TransactionTypeFilter;
  accountId?: string;
  q?: string;
  /** Inclui as subcategorias. */
  categoryId?: string;
  tagId?: string;
  isPaid?: boolean;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export interface GetTransactionsResult {
  items: TransactionItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function parseDay(value: string | undefined, endOfDay: boolean): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

async function predictedItems(params: GetTransactionsParams, from: Date | undefined, to: Date): Promise<TransactionItem[]> {
  const q = params.q?.trim().toLowerCase();
  const found = (await getPredicted(params.userId, { gte: from, lt: new Date(to.getTime() + 1) })).filter(
    (p) =>
      (!params.type || p.type === params.type) &&
      (!params.accountId || p.account.id === params.accountId) &&
      (!params.categoryId || p.category?.id === params.categoryId || p.category?.parentId === params.categoryId) &&
      (!params.tagId || p.tagIds.includes(params.tagId)) &&
      (!q || p.description.toLowerCase().includes(q)),
  );
  if (!found.length) return [];
  const tags = await getPrisma().tag.findMany({ where: { userId: params.userId }, select: { id: true, name: true, color: true } });
  return found.map((p) => ({
    id: p.id,
    type: p.type,
    amount: p.amount,
    description: p.description,
    date: p.date.toISOString(),
    notes: p.notes,
    account: { id: p.account.id, name: p.account.name, type: p.account.type, color: p.account.color },
    category: p.category && { name: p.category.name, icon: p.category.icon, color: p.category.color },
    categoryId: p.category?.id ?? null,
    transferAccount: null,
    isPaid: false,
    isIgnored: p.isIgnored,
    isFavorite: false,
    invoiceMonth: p.invoiceMonth,
    installmentGroupId: null,
    installmentNumber: null,
    installmentTotal: null,
    recurringRuleId: p.ruleId,
    isPredicted: true,
    tags: tags.filter((t) => p.tagIds.includes(t.id)),
  }));
}

export async function getTransactions(params: GetTransactionsParams): Promise<GetTransactionsResult> {
  const prisma = getPrisma();
  const pageSize = params.pageSize && params.pageSize > 0 ? params.pageSize : 20;
  const requestedPage = params.page && params.page > 0 ? Math.floor(params.page) : 1;

  const where: Prisma.TransactionWhereInput = { account: { userId: params.userId } };
  if (params.type) where.type = params.type;
  // Transferências recebidas também aparecem no extrato da conta de destino.
  if (params.accountId) where.OR = [{ accountId: params.accountId }, { transferAccountId: params.accountId }];
  if (params.categoryId) where.category = { OR: [{ id: params.categoryId }, { parentId: params.categoryId }] };
  if (params.tagId) where.tags = { some: { tagId: params.tagId } };
  if (params.isPaid !== undefined) where.isPaid = params.isPaid;
  if (params.q && params.q.trim()) {
    where.description = { contains: params.q.trim(), mode: "insensitive" };
  }
  const from = parseDay(params.from, false);
  const to = parseDay(params.to, true);
  if (from || to) {
    where.date = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  }

  // Previsto das fixas: só quando o período tem data final.
  const upcoming = to && params.isPaid !== true ? await predictedItems(params, from, to) : [];
  const total = (await prisma.transaction.count({ where })) + upcoming.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const rows = await prisma.transaction.findMany({
    where,
    include: {
      account: { select: { id: true, name: true, type: true, color: true } },
      category: { select: { name: true, icon: true, color: true } },
      transferAccount: { select: { id: true, name: true } },
      tags: { select: { tag: { select: { id: true, name: true, color: true } } } },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    // Com previstos, a paginação é feita depois de juntar as duas listas.
    skip: upcoming.length ? 0 : (page - 1) * pageSize,
    take: upcoming.length ? page * pageSize : pageSize,
  });

  const items: TransactionItem[] = rows.map((r) => ({
    id: r.id,
    type: r.type,
    amount: Number(r.amount),
    description: r.description,
    date: r.date.toISOString(),
    notes: r.notes,
    account: r.account,
    category: r.category,
    categoryId: r.categoryId,
    transferAccount: r.transferAccount,
    isPaid: r.isPaid,
    isIgnored: r.isIgnored,
    isFavorite: r.isFavorite,
    invoiceMonth: r.invoiceMonth,
    installmentGroupId: r.installmentGroupId,
    installmentNumber: r.installmentNumber,
    installmentTotal: r.installmentTotal,
    recurringRuleId: r.recurringRuleId,
    isPredicted: false,
    tags: r.tags.map((t) => t.tag),
  }));

  if (upcoming.length) {
    const merged = [...upcoming, ...items].sort((a, b) => b.date.localeCompare(a.date));
    return { items: merged.slice((page - 1) * pageSize, page * pageSize), total, page, pageSize, totalPages };
  }

  return { items, total, page, pageSize, totalPages };
}
