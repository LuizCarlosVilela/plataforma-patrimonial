"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { TransactionModal } from "@/components/shared/transaction-modal";

export interface TransactionFilters {
  type: string;
  accountId: string;
  q: string;
  from: string;
  to: string;
}

interface Props {
  filters: TransactionFilters;
  accounts: Array<{ id: string; name: string; type: string; color?: string | null; icon?: string | null }>;
  categories: Array<{ id: string; name: string; icon?: string | null; color?: string | null }>;
  /** Abre o modal já no tipo escolhido (atalhos do dashboard). */
  openNew?: "INCOME" | "EXPENSE";
  /** Mês selecionado ("" = atual, "all" = todos). */
  month?: string;
}

const fieldClass =
  "w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

export function TransactionsToolbar({ filters, accounts, categories, openNew, month }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [modalOpen, setModalOpen] = useState(Boolean(openNew));
  const [q, setQ] = useState(filters.q);

  function apply(next: Partial<TransactionFilters>) {
    const merged = { ...filters, q, ...next };
    const sp = new URLSearchParams();
    if (merged.type) sp.set("type", merged.type);
    if (merged.accountId) sp.set("accountId", merged.accountId);
    if (merged.q.trim()) sp.set("q", merged.q.trim());
    if (merged.from) sp.set("from", merged.from);
    if (merged.to) sp.set("to", merged.to);
    if (month && !merged.from && !merged.to) sp.set("month", month);
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  const hasFilters = Boolean(filters.type || filters.accountId || filters.q || filters.from || filters.to);

  return (
    <>
      <div className="flex items-center justify-between mb-4 gap-3">
        <h1 className="text-xl font-bold text-white">Extrato</h1>
        <button
          type="button"
          data-testid="tx-new"
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-4 rounded-xl font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Nova Transação
        </button>
      </div>

      <form
        className="grid grid-cols-2 gap-2 mb-4 md:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          apply({});
        }}
      >
        <div className="relative col-span-2 md:col-span-2">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            data-testid="tx-filter-q"
            aria-label="Buscar descrição"
            placeholder="Buscar descrição"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => {
              if (q !== filters.q) apply({ q });
            }}
            className={`${fieldClass} pl-9`}
          />
        </div>
        <select
          data-testid="tx-filter-type"
          aria-label="Tipo"
          value={filters.type}
          onChange={(e) => apply({ type: e.target.value })}
          className={fieldClass}
        >
          <option value="">Todos os tipos</option>
          <option value="INCOME">Receitas</option>
          <option value="EXPENSE">Despesas</option>
          <option value="TRANSFER">Transferências</option>
        </select>
        <select
          data-testid="tx-filter-account"
          aria-label="Conta"
          value={filters.accountId}
          onChange={(e) => apply({ accountId: e.target.value })}
          className={fieldClass}
        >
          <option value="">Todas as contas</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          data-testid="tx-filter-from"
          aria-label="De"
          value={filters.from}
          onChange={(e) => apply({ from: e.target.value })}
          className={fieldClass}
        />
        <input
          type="date"
          data-testid="tx-filter-to"
          aria-label="Até"
          value={filters.to}
          onChange={(e) => apply({ to: e.target.value })}
          className={fieldClass}
        />
        {hasFilters && (
          <button
            type="button"
            data-testid="tx-filter-clear"
            onClick={() => {
              setQ("");
              router.push(pathname);
            }}
            className="col-span-2 md:col-span-6 text-xs text-indigo-400 hover:underline text-left"
          >
            Limpar filtros
          </button>
        )}
      </form>

      <TransactionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          if (openNew) router.replace(pathname);
        }}
        initialType={openNew}
        accounts={accounts}
        categories={categories}
      />
    </>
  );
}
