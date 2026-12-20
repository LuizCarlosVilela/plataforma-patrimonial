import { parseDay, today, monthRange } from "@/lib/finance";
import { getPrisma } from "@/lib/prisma";
import { applyDueRecurring } from "@/server/recurring";
import { getTransactions, type TransactionItem } from "./transactions";

export const EXPORT_LIMIT = 10_000;

export interface ExportFilters {
  from: string;
  to: string;
  type?: "INCOME" | "EXPENSE" | "TRANSFER";
  accountId?: string;
  categoryId?: string;
  status?: "paid" | "pending";
}

/** Parâmetros da URL; o que for inválido é ignorado. Sem período, o mês atual. */
export function parseExportFilters(params: Record<string, string | string[] | undefined>): ExportFilters {
  const one = (name: string) => (typeof params[name] === "string" ? (params[name] as string) : "");
  const { gte, lt } = monthRange(today().toISOString().slice(0, 7));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  let from = iso(parseDay(one("from")) ?? gte);
  let to = iso(parseDay(one("to")) ?? new Date(lt.getTime() - 86_400_000));
  if (from > to) [from, to] = [to, from];
  const type = (["INCOME", "EXPENSE", "TRANSFER"] as const).find((t) => t === one("type"));
  const status = (["paid", "pending"] as const).find((s) => s === one("status"));
  return { from, to, type, status, accountId: one("accountId") || undefined, categoryId: one("categoryId") || undefined };
}

export async function getExport(userId: string, filters: ExportFilters) {
  await applyDueRecurring(userId);
  const { status, ...rest } = filters;
  // Sempre limitado ao dono: conta ou categoria de outra pessoa não traz nada.
  const { items, total } = await getTransactions({
    ...rest,
    userId,
    isPaid: status && status === "paid",
    pageSize: EXPORT_LIMIT,
  });
  return { items, truncated: total > items.length };
}

/** Listas dos filtros; inclui arquivadas porque o histórico continua exportável. */
export async function getExportOptions(userId: string) {
  const prisma = getPrisma();
  const [accounts, categories] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({
      where: { OR: [{ userId: null }, { userId }] },
      select: { id: true, name: true, parent: { select: { name: true } } },
    }),
  ]);
  return {
    accounts,
    categories: categories
      .map((c) => ({ id: c.id, name: c.parent ? `${c.parent.name} › ${c.name}` : c.name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}

const TYPE_LABEL = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" } as const;

export const typeLabel = (t: TransactionItem) => TYPE_LABEL[t.type];

export function statusLabel(t: TransactionItem): string {
  const paid = t.isPaid ? (t.type === "INCOME" ? "Recebida" : "Paga") : "Pendente";
  return [paid, t.isPredicted && "prevista", t.isIgnored && "ignorada"].filter(Boolean).join(", ");
}

export const dateLabel = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

export function exportRows(items: TransactionItem[]): (string | number)[][] {
  return [
    ["Data", "Descrição", "Tipo", "Categoria", "Conta", "Conta destino", "Valor", "Situação", "Tags", "Observação"],
    ...items.map((t) => [
      dateLabel(t.date),
      t.description,
      typeLabel(t),
      t.category?.name ?? "",
      t.account.name,
      t.transferAccount?.name ?? "",
      t.amount,
      statusLabel(t),
      t.tags.map((tag) => tag.name).join(", "),
      t.notes ?? "",
    ]),
  ];
}

/** Mesma regra dos relatórios: transferências, ignorados e créditos no cartão ficam fora. */
export function exportTotals(items: TransactionItem[]) {
  let income = 0;
  let expense = 0;
  for (const t of items) {
    if (t.isIgnored) continue;
    if (t.type === "EXPENSE") expense += Math.round(t.amount * 100);
    else if (t.type === "INCOME" && t.account.type !== "CREDIT_CARD") income += Math.round(t.amount * 100);
  }
  return { income: income / 100, expense: expense / 100, balance: (income - expense) / 100 };
}
