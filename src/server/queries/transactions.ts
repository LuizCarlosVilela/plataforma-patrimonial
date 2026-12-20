import { getPrisma } from "@/lib/prisma";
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
  invoiceMonth: string | null;
  installmentGroupId: string | null;
  installmentNumber: number | null;
  installmentTotal: number | null;
  recurringRuleId: string | null;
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

  const total = await prisma.transaction.count({ where });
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
    skip: (page - 1) * pageSize,
    take: pageSize,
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
    invoiceMonth: r.invoiceMonth,
    installmentGroupId: r.installmentGroupId,
    installmentNumber: r.installmentNumber,
    installmentTotal: r.installmentTotal,
    recurringRuleId: r.recurringRuleId,
    tags: r.tags.map((t) => t.tag),
  }));

  return { items, total, page, pageSize, totalPages };
}
