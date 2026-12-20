import { Suspense } from "react";
import Link from "next/link";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { monthRange, parseMonth } from "@/lib/finance";
import { ArrowUpRight, ArrowDownRight, ArrowLeftRight } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getTransactions, type TransactionTypeFilter, type TransactionItem } from "@/server/queries/transactions";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { TransactionsPagination } from "@/components/transactions/transactions-pagination";
import { DeleteButton } from "@/components/forms/action-form";
import { applyDueRecurring } from "@/server/recurring";
import { deleteRecurring } from "@/server/actions/recurring";
import { removeTransaction } from "@/server/actions/transaction-delete";

type SearchParams = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

const TYPES: readonly string[] = ["INCOME", "EXPENSE", "TRANSFER"];

function signed(tx: TransactionItem): number {
  if (tx.type === "TRANSFER") return 0;
  return tx.type === "INCOME" ? tx.amount : -tx.amount;
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;

  const typeRaw = one(sp.type);
  const type = TYPES.includes(typeRaw) ? (typeRaw as TransactionTypeFilter) : undefined;
  const filters = {
    type: type ?? "",
    accountId: one(sp.accountId),
    q: one(sp.q),
    from: one(sp.from),
    to: one(sp.to),
  };
  const pageNum = parseInt(one(sp.page), 10);

  // Sem datas escolhidas, o extrato mostra um mês (o atual por padrão) ou, a pedido, tudo.
  const customRange = Boolean(filters.from || filters.to);
  const allPeriods = !customRange && one(sp.month) === "all";
  const month = parseMonth(sp.month);
  const range = monthRange(month);
  const period = customRange
    ? { from: filters.from, to: filters.to }
    : allPeriods
      ? {}
      : { from: range.gte.toISOString().slice(0, 10), to: new Date(range.lt.getTime() - 1).toISOString().slice(0, 10) };
  const kept = { type: filters.type, accountId: filters.accountId, q: filters.q };
  const allQuery = new URLSearchParams(Object.entries({ ...kept, month: "all" }).filter(([, v]) => v));

  const prisma = getPrisma();
  await applyDueRecurring(user.id);
  const recurring = await prisma.recurringRule.findMany({
    where: { account: { userId: user.id } },
    orderBy: { nextDate: "asc" },
  });
  const [accounts, categories, result] = await Promise.all([
    prisma.account.findMany({
      where: { userId: user.id, archivedAt: null },
      select: { id: true, name: true, type: true, color: true, icon: true },
      orderBy: { name: "asc" },
    }),
    prisma.category.findMany({
      where: { archivedAt: null, OR: [{ userId: null }, { userId: user.id }] },
      select: { id: true, name: true, icon: true, color: true },
      orderBy: { name: "asc" },
    }),
    getTransactions({
      userId: user.id,
      type,
      accountId: filters.accountId || undefined,
      q: filters.q || undefined,
      from: period.from || undefined,
      to: period.to || undefined,
      page: Number.isFinite(pageNum) ? pageNum : 1,
      pageSize: 20,
    }),
  ]);

  const groups = new Map<string, TransactionItem[]>();
  for (const tx of result.items) {
    const key = new Date(tx.date).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    const list = groups.get(key);
    if (list) list.push(tx);
    else groups.set(key, [tx]);
  }

  const hasFilters = Boolean(filters.type || filters.accountId || filters.q || filters.from || filters.to);

  return (
    <>
      <TransactionsToolbar
        month={allPeriods ? "all" : one(sp.month)}
        openNew={sp.new === "INCOME" || sp.new === "EXPENSE" ? sp.new : undefined} filters={filters} accounts={accounts} categories={categories} />

      {!customRange && (
        <div className="mb-4">
          {allPeriods ? (
            <p className="text-sm text-slate-400">
              Mostrando todos os períodos.{" "}
              <Link href="/transactions" className="text-indigo-400 hover:underline">
                Voltar ao mês atual
              </Link>
            </p>
          ) : (
            <>
              <MonthPicker basePath="/transactions" month={month} params={kept} />
              <Link href={`/transactions?${allQuery}`} className="text-xs text-indigo-400 hover:underline">
                Ver todos os períodos
              </Link>
            </>
          )}
        </div>
      )}

      {recurring.length > 0 && (
        <details className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 mb-4" open>
          <summary className="text-sm text-slate-300 cursor-pointer">Recorrências mensais ({recurring.length})</summary>
          {recurring.map((r) => (
            <div key={r.id} data-testid="recurring-item" className="flex items-center justify-between gap-3 pt-2 text-sm">
              <span className="text-slate-300 truncate">{r.description}</span>
              <span className="ml-auto text-xs text-slate-400">
                {formatBRL(Number(r.amount))} · próximo {r.nextDate.toLocaleDateString("pt-BR", { timeZone: "UTC" })}
              </span>
              <DeleteButton action={deleteRecurring} id={r.id} label={`recorrência ${r.description}`} />
            </div>
          ))}
        </details>
      )}

      {result.total === 0 ? (
        <div
          className="bg-slate-900/70 border border-slate-800 rounded-xl p-8 text-center"
          data-testid="tx-empty"
        >
          <ArrowUpRight className="w-16 h-16 mx-auto text-slate-600 mb-4" />
          <h3 className="text-lg font-medium text-white mb-1">Nenhuma transação encontrada</h3>
          <p className="text-slate-400 text-sm">
            {hasFilters
              ? "Ajuste os filtros para ver outros resultados."
              : accounts.length === 0
                ? "Cadastre uma conta e comece a registrar suas despesas e receitas."
                : "Comece registrando suas despesas e receitas."}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Array.from(groups.entries()).map(([date, txs]) => {
            const dayTotal = txs.reduce((sum, tx) => sum + signed(tx), 0);
            return (
              <div key={date} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-300 capitalize">{date}</span>
                  <span className={`text-sm font-semibold ${dayTotal >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {dayTotal > 0 ? "+" : ""}
                    {formatBRL(dayTotal)}
                  </span>
                </div>
                <div className="space-y-1">
                  {txs.map((tx) => (
                    <div
                      key={tx.id}
                      data-testid="tx-row"
                      className="flex items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${
                            tx.type === "INCOME"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : tx.type === "EXPENSE"
                                ? "bg-rose-500/20 text-rose-500"
                                : "bg-slate-500/20 text-slate-300"
                          }`}
                        >
                          {tx.type === "INCOME" ? (
                            <ArrowDownRight className="w-5 h-5" />
                          ) : tx.type === "EXPENSE" ? (
                            <ArrowUpRight className="w-5 h-5" />
                          ) : (
                            <ArrowLeftRight className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{tx.description}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {tx.account.name}
                            {tx.category ? ` • ${tx.category.name}` : ""}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`ml-auto text-sm font-semibold shrink-0 ${
                          tx.type === "INCOME"
                            ? "text-emerald-400"
                            : tx.type === "EXPENSE"
                              ? "text-rose-400"
                              : "text-slate-300"
                        }`}
                      >
                        {tx.type === "INCOME" ? "+" : tx.type === "EXPENSE" ? "-" : ""}
                        {formatBRL(tx.amount)}
                      </span>
                      <DeleteButton action={removeTransaction} id={tx.id} label={tx.description} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {result.total > 0 && (
        <Suspense fallback={null}>
          <TransactionsPagination page={result.page} totalPages={result.totalPages} total={result.total} />
        </Suspense>
      )}
    </>
  );
}
