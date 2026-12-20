import { prisma } from "@/lib/prisma";
import { classify, queryPeriod, totals, type FlowTx } from "@/lib/finance";
import { goalProgress } from "@/lib/goal";
import { computeNetWorth } from "@/lib/net-worth";
import { getPredicted } from "@/server/recurring";

/**
 * Ferramentas do Advisor. TODAS são escopadas pelo userId da sessão
 * (nunca por id vindo do modelo).
 */

export type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export const TOOL_DEFS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "get_net_worth",
      description: "Patrimônio líquido, total de ativos e passivos (cartões de crédito) do cliente.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "list_accounts",
      description: "Lista as contas do cliente com tipo, saldo atual e última sincronização.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "query_transactions",
      description:
        "Consulta transações do cliente em um período, com filtros opcionais, e retorna totais por categoria. " +
        "Sem datas, considera o mês atual inteiro (para o total de um mês, use do primeiro ao último dia). " +
        "expense são as despesas e já incluem os investimentos, informados à parte em investment.",
      parameters: {
        type: "object",
        properties: {
          from: { type: "string", description: "Data inicial YYYY-MM-DD" },
          to: { type: "string", description: "Data final YYYY-MM-DD" },
          type: { type: "string", enum: ["INCOME", "EXPENSE", "TRANSFER"] },
          category: { type: "string", description: "Trecho do nome da categoria" },
          limit: { type: "integer", minimum: 1, maximum: 50 },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_goals",
      description: "Metas financeiras do cliente com progresso e prazo.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
];

const num = (v: unknown) => Number(v);
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

async function getNetWorth(userId: string) {
  const [accounts, items] = await Promise.all([
    prisma.account.findMany({ where: { userId } }),
    prisma.patrimonyItem.findMany({ where: { userId } }),
  ]);
  const { assets, liabilities, netWorth } = computeNetWorth(accounts, items);
  return { netWorth, totalAssets: assets, totalLiabilities: liabilities, currency: "BRL" };
}

async function listAccounts(userId: string) {
  const accounts = await prisma.account.findMany({ where: { userId, archivedAt: null }, orderBy: { name: "asc" } });
  return accounts.map((a) => ({
    name: a.name,
    type: a.type,
    balance: num(a.currentBalance),
    currency: a.currency,
    lastSyncedAt: a.lastSyncedAt,
    source: a.openFinanceItemId ? "open_finance" : "manual",
  }));
}

async function queryTransactions(userId: string, args: Record<string, unknown>) {
  const { from, to } = queryPeriod(isDate(args.from) ? args.from : undefined, isDate(args.to) ? args.to : undefined);
  const type = ["INCOME", "EXPENSE", "TRANSFER"].includes(String(args.type)) ? (args.type as "INCOME" | "EXPENSE" | "TRANSFER") : undefined;
  const category = typeof args.category === "string" && args.category.trim() ? args.category.trim().slice(0, 60) : undefined;
  const limit = Math.min(Math.max(Number(args.limit) || 10, 1), 50);

  const where = {
    account: { userId },
    isIgnored: false,
    date: { gte: from, lte: to },
    ...(type ? { type } : {}),
    ...(category ? { category: { name: { contains: category, mode: "insensitive" as const } } } : {}),
  };

  const [rows, all] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: { category: { select: { name: true } }, account: { select: { name: true } } },
      orderBy: { date: "desc" },
      take: limit,
    }),
    prisma.transaction.findMany({
      where,
      select: {
        type: true,
        amount: true,
        date: true,
        account: { select: { type: true } },
        category: { select: { id: true, name: true, parentId: true } },
      },
      take: 2000,
    }),
  ]);

  // Fixas que ainda vão vencer no período entram nos totais, como no extrato.
  const upcoming = (await getPredicted(userId, { gte: from, lt: new Date(to.getTime() + 86_400_000) })).filter(
    (p) => !p.isIgnored && (!type || p.type === type) && (!category || p.category?.name.toLowerCase().includes(category.toLowerCase())),
  );
  const every = [...all, ...upcoming];
  const flows: FlowTx[] = every.map((t) => ({
    type: t.type,
    amount: num(t.amount),
    date: t.date,
    accountType: t.account.type,
    categoryId: t.category?.id ?? null,
    rootCategoryId: t.category?.parentId ?? t.category?.id ?? null,
    rootCategoryName: null,
  }));
  // Mesma regra do resto do app: pagamento/estorno em cartão não é receita.
  const sum = totals(flows);
  const byCategory: Record<string, number> = {};
  flows.forEach((flow, i) => {
    const side = classify(flow);
    if (side !== "expense" && side !== "investment") return;
    const key = every[i].category?.name ?? "Sem categoria";
    byCategory[key] = (byCategory[key] ?? 0) + flow.amount;
  });
  const expense = (Math.round(sum.expense * 100) + Math.round(sum.investment * 100)) / 100;

  return {
    period: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
    totals: { income: sum.income, expense, investment: sum.investment, balance: sum.balance, count: every.length },
    expensesByCategory: Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([category, total]) => ({ category, total })),
    transactions: rows.map((t) => ({
      date: t.date.toISOString().slice(0, 10),
      description: t.description,
      type: t.type,
      amount: num(t.amount),
      category: t.category?.name ?? null,
      account: t.account.name,
    })),
  };
}

async function getGoals(userId: string) {
  const rows = await prisma.goal.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: { account: { select: { currentBalance: true } } },
  });
  const goals = rows.map((g) => ({ ...g, ...goalProgress(g) }));
  return goals.map((g) => {
    const target = num(g.targetAmount);
    const current = num(g.currentAmount);
    return {
      title: g.title,
      status: g.status,
      targetAmount: target,
      currentAmount: current,
      remaining: Math.max(target - current, 0),
      progress: target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0,
      targetDate: g.targetDate ? g.targetDate.toISOString().slice(0, 10) : null,
    };
  });
}

export async function executeTool(name: string, rawArgs: unknown, userId: string): Promise<unknown> {
  const args = rawArgs && typeof rawArgs === "object" ? (rawArgs as Record<string, unknown>) : {};
  switch (name) {
    case "get_net_worth":
      return getNetWorth(userId);
    case "list_accounts":
      return listAccounts(userId);
    case "query_transactions":
      return queryTransactions(userId, args);
    case "get_goals":
      return getGoals(userId);
    default:
      return { error: `Ferramenta desconhecida: ${name}` };
  }
}
