import { Suspense } from "react";
import { cookies } from "next/headers";
import { GroupToggle } from "@/components/transactions/group-toggle";
import { GROUP_COOKIE, groupByInvoice } from "@/lib/invoice-lines";
import Link from "next/link";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { monthRange, parseDay, parseMonth } from "@/lib/finance";
import { ArrowUpRight } from "lucide-react";
import { getPrisma } from "@/lib/prisma";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getTransactions, type TransactionTypeFilter } from "@/server/queries/transactions";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { TransactionsPagination } from "@/components/transactions/transactions-pagination";
import { DeleteButton } from "@/components/forms/action-form";
import { applyDueRecurring } from "@/server/recurring";
import { deleteRecurring } from "@/server/actions/recurring";
import { TransactionList } from "@/components/transactions/transaction-list";
import { MonthSummaryCards } from "@/components/transactions/month-summary";
import { getMonthSummary, getPeriodSummary } from "@/server/queries/home";

type SearchParams = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

const TYPES: readonly string[] = ["INCOME", "EXPENSE", "TRANSFER"];

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  const sp = await searchParams;

  const typeRaw = one(sp.type);
  const type = TYPES.includes(typeRaw) ? (typeRaw as TransactionTypeFilter) : undefined;
  const filters = {
    type: type ?? "",
    accountId: one(sp.accountId),
    q: one(sp.q),
    categoryId: one(sp.categoryId),
    tagId: one(sp.tagId),
    paid: one(sp.paid) === "1" || one(sp.paid) === "0" ? one(sp.paid) : "",
    from: one(sp.from),
    to: one(sp.to),
  };
  const pageNum = parseInt(one(sp.page), 10);
  const grouped = (await cookies()).get(GROUP_COOKIE)?.value === "1";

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
  const kept = { type: filters.type, accountId: filters.accountId, q: filters.q, categoryId: filters.categoryId, tagId: filters.tagId, paid: filters.paid };
  const allQuery = new URLSearchParams(Object.entries({ ...kept, month: "all" }).filter(([, v]) => v));

  const prisma = getPrisma();
  await applyDueRecurring(user.id);
  const recurring = await prisma.recurringRule.findMany({
    where: { account: { userId: user.id } },
    orderBy: { nextDate: "asc" },
  });
  const wholePeriod = customRange || allPeriods;
  const dayLabel = (value: string) => parseDay(value)?.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  const [fromLabel, toLabel] = [dayLabel(filters.from), dayLabel(filters.to)];
  const periodLabel = !wholePeriod
    ? undefined
    : fromLabel && toLabel
      ? `de ${fromLabel} até ${toLabel}`
      : fromLabel
        ? `a partir de ${fromLabel}`
        : toLabel
          ? `até ${toLabel}`
          : "de todos os períodos";
  const [accountsCount, summary, result] = await Promise.all([
    prisma.account.count({ where: { userId: user.id, archivedAt: null } }),
    wholePeriod ? getPeriodSummary(user.id, period) : getMonthSummary(user.id, month),
    getTransactions({
      userId: user.id,
      type,
      accountId: filters.accountId || undefined,
      q: filters.q || undefined,
      categoryId: filters.categoryId || undefined,
      tagId: filters.tagId || undefined,
      isPaid: filters.paid ? filters.paid === "1" : undefined,
      from: period.from || undefined,
      to: period.to || undefined,
      // Agrupado, a paginação é por linha: cada fatura precisa vir inteira.
      page: grouped || !Number.isFinite(pageNum) ? 1 : pageNum,
      pageSize: grouped ? 10_000 : 20,
    }),
  ]);

  let { items, page, totalPages } = result;
  if (grouped) {
    const lines = groupByInvoice(result.items);
    totalPages = Math.max(1, Math.ceil(lines.length / 20));
    page = Math.min(pageNum > 0 ? pageNum : 1, totalPages);
    items = lines.slice((page - 1) * 20, page * 20).flatMap((line) => (line.kind === "tx" ? [line.tx] : line.items));
  }

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <>
      <TransactionsToolbar
        month={allPeriods ? "all" : one(sp.month)}
        openNew={sp.new === "INCOME" || sp.new === "EXPENSE" ? sp.new : undefined}
        filters={filters}
      />

      <MonthSummaryCards summary={summary} period={periodLabel} />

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
        <details className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 mb-4">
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

      <GroupToggle grouped={grouped} />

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
              : accountsCount === 0
                ? "Cadastre uma conta e comece a registrar suas despesas e receitas."
                : "Comece registrando suas despesas e receitas."}
          </p>
        </div>
      ) : (
        <TransactionList items={items} grouped={grouped} />
      )}

      {result.total > 0 && (
        <Suspense fallback={null}>
          <TransactionsPagination page={page} totalPages={totalPages} total={result.total} />
        </Suspense>
      )}
    </>
  );
}
