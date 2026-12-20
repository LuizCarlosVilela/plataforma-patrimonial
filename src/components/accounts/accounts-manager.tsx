"use client";

import { useState, useTransition } from "react";
import { CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import { deleteAccount, getAccountImpact, setAccountArchived } from "@/server/actions/accounts";
import type { DeletionImpact } from "@/server/services/accounts";
import type { AccountDTO } from "@/lib/account";
import { formatBRL } from "@/lib/utils";
import { AccountForm, ACCOUNT_TYPE_LABELS } from "./account-form";
import { BankBadge } from "./bank-badge";
import { findBank } from "@/lib/banks";
import Link from "next/link";
import { ArchiveButton } from "@/components/cards/invoice-actions";
import { NewEntryLink } from "@/components/entry/entry-provider";

export function AccountsManager({
  initialAccounts,
  predicted,
  totals,
  initialEditId,
  initialNewCard,
}: {
  initialAccounts: AccountDTO[];
  predicted: Record<string, number>;
  totals: { current: number; predicted: number };
  /** Vindos da tela de cartões: abrem o formulário direto. */
  initialEditId?: string;
  initialNewCard?: boolean;
}) {
  const [accounts, setAccounts] = useState<AccountDTO[]>(initialAccounts);
  const [creating, setCreating] = useState(Boolean(initialNewCard));
  const [editingId, setEditingId] = useState<string | null>(initialEditId ?? null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Lançamentos e arquivamentos atualizam a página: a lista acompanha o servidor.
  const [source, setSource] = useState(initialAccounts);
  if (source !== initialAccounts) {
    setSource(initialAccounts);
    setAccounts(initialAccounts);
  }
  const active = accounts.filter((a) => !a.archived);
  const archived = accounts.filter((a) => a.archived);

  const [impact, setImpact] = useState<DeletionImpact | null>(null);

  function askDelete(id: string) {
    setError(null);
    setImpact(null);
    setConfirmId(id);
    startTransition(async () => {
      const res = await getAccountImpact(id);
      if (res.ok) setImpact(res.impact);
      else setError(res.error);
    });
  }

  function handleArchive(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await setAccountArchived(id, true);
      if (res.ok) setConfirmId(null);
      else setError(res.error);
    });
  }

  function handleDelete(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await deleteAccount(id);
      if (res.ok) {
        setAccounts((prev) => prev.filter((a) => a.id !== id));
        setConfirmId(null);
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6 gap-2">
        <h1 className="text-xl font-bold text-white">Minhas Contas</h1>
        <button
          type="button"
          data-testid="account-new"
          onClick={() => {
            setCreating(true);
            setEditingId(null);
          }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-4 rounded-xl font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Nova Conta
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <div data-testid="accounts-current" className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          <p className="text-xs text-slate-400">Saldo atual</p>
          <p className="font-bold text-white">{formatBRL(totals.current)}</p>
        </div>
        <div data-testid="accounts-predicted" className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          <p className="text-xs text-slate-400">Saldo previsto no mês</p>
          <p className="font-bold text-white">{formatBRL(totals.predicted)}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm text-rose-400">
          {error}
        </p>
      )}

      {creating && (
        <div className="mb-4">
          <AccountForm
            accounts={accounts}
            defaultType={initialNewCard ? "CREDIT_CARD" : undefined}
            onCancel={() => setCreating(false)}
            onDone={(account) => {
              setAccounts((prev) => [account, ...prev]);
              setCreating(false);
            }}
          />
        </div>
      )}

      <div className="space-y-3">
        {active.length === 0 && !creating ? (
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-8 text-center">
            <CreditCard className="w-16 h-16 mx-auto text-slate-600 mb-4" />
            <h3 className="text-lg font-medium text-white mb-1">Nenhuma conta cadastrada</h3>
            <p className="text-slate-400 text-sm mb-4">
              Adicione suas contas para começar a controlar seu patrimônio
            </p>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="text-indigo-400 hover:underline text-sm"
            >
              Adicionar primeira conta
            </button>
          </div>
        ) : (
          active.map((account) =>
            editingId === account.id ? (
              <AccountForm
                key={account.id}
                account={account}
                accounts={accounts}
                onCancel={() => setEditingId(null)}
                onDone={(updated) => {
                  setAccounts((prev) =>
                    prev.map((a) => {
                      if (a.id === updated.id) return updated;
                      // Conta que virou cartão deixa de pagar outros cartões (mesma regra do servidor).
                      return updated.type === "CREDIT_CARD" && a.paymentAccountId === updated.id
                        ? { ...a, paymentAccountId: null }
                        : a;
                    })
                  );
                  setEditingId(null);
                }}
              />
            ) : (
              <div
                key={account.id}
                data-testid="account-item"
                className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {findBank(account.bankName ?? "") ? (
                    <BankBadge bank={findBank(account.bankName ?? "")!} className="w-10 h-10 text-xs" />
                  ) : (
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
                      <CreditCard className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">{account.name}</p>
                    <p className="text-xs text-slate-400">
                      {ACCOUNT_TYPE_LABELS[account.type]}
                      {account.isBusiness && " · Empresa"}
                      {account.bankName && ` · ${account.bankName}`}
                      {account.brand && ` · ${account.brand}`}
                      {account.lastFourDigits && ` •••• ${account.lastFourDigits}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 ml-auto">
                  <span
                    className={`font-semibold ${
                      account.type === "CREDIT_CARD" || account.currentBalance < 0
                        ? "text-rose-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {formatBRL(account.currentBalance)}
                  </span>
                  {confirmId !== account.id && (
                    <>
                      <button
                        type="button"
                        aria-label={`Editar ${account.name}`}
                        data-testid="account-edit"
                        onClick={() => {
                          setEditingId(account.id);
                          setCreating(false);
                        }}
                        className="p-2 text-slate-400 hover:text-white"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Excluir ${account.name}`}
                        data-testid="account-delete"
                        onClick={() => askDelete(account.id)}
                        className="p-2 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
                {confirmId === account.id && (
                  <div role="alertdialog" aria-label={`Excluir ${account.name}`} className="basis-full border border-rose-500/50 rounded-xl p-3 space-y-2 text-sm">
                    {!impact ? (
                      <p className="text-slate-400">Verificando o histórico...</p>
                    ) : impact.transfers > 0 ? (
                      <p data-testid="account-delete-warning" className="text-slate-200">
                        Esta conta tem {impact.transfers} transferência(s) com outras contas e não pode ser excluída. Arquive para
                        escondê-la e manter o histórico.
                      </p>
                    ) : (
                      <p data-testid="account-delete-warning" className="text-slate-200">
                        {impact.transactions + impact.recurring + impact.payments > 0
                          ? `Excluir apaga de vez ${impact.transactions} lançamento(s), ${impact.recurring} recorrência(s)${account.type === "CREDIT_CARD" ? ` e ${impact.payments} pagamento(s) de fatura` : ""}. ${account.type !== "CREDIT_CARD" && impact.payments ? `${impact.payments} pagamento(s) de fatura ficam sem conta de origem. ` : ""}Para manter o histórico, arquive.`
                          : "Excluir esta conta? Ela não tem histórico."}
                      </p>
                    )}
                    <div className="flex flex-wrap justify-end gap-2">
                      <button type="button" disabled={pending} onClick={() => setConfirmId(null)} className="px-3 py-2 text-slate-300 hover:text-white">
                        Cancelar
                      </button>
                      <button type="button" data-testid="account-delete-archive" disabled={pending} onClick={() => handleArchive(account.id)} className="px-3 py-2 rounded-xl border border-slate-700 text-slate-200 disabled:opacity-60">
                        Arquivar
                      </button>
                      {impact && impact.transfers === 0 && (
                        <button type="button" data-testid="account-delete-confirm" disabled={pending} onClick={() => handleDelete(account.id)} className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-60">
                          {pending ? "Excluindo..." : "Excluir"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <div className="basis-full flex flex-wrap items-center justify-end gap-2">
                  {predicted[account.id] !== undefined && (
                    <span data-testid="account-predicted" className="mr-auto text-xs text-slate-400">
                      Previsto: {formatBRL(predicted[account.id])}
                    </span>
                  )}
                  {account.type === "CREDIT_CARD" && (
                    <Link href={`/cards/${account.id}`} className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200">Ver fatura</Link>
                  )}
                  <NewEntryLink
                    kind={account.type === "CREDIT_CARD" ? "CARD" : "EXPENSE"}
                    preset={{ accountId: account.id }}
                    className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200"
                  >
                    Adicionar despesa
                  </NewEntryLink>
                  <ArchiveButton id={account.id} name={account.name} archived={false} />
                </div>
                {account.type === "CREDIT_CARD" && account.creditLimit !== null && (
                  <dl
                    data-testid="card-details"
                    className="basis-full grid grid-cols-1 sm:grid-cols-2 gap-1 border-t border-slate-800 pt-3 text-xs text-slate-400"
                  >
                    <div>Limite: {formatBRL(account.creditLimit)}</div>
                    <div>Disponível: {formatBRL(account.creditLimit - account.currentBalance)}</div>
                    <div>
                      Fecha dia {account.closingDay} · Vence dia {account.dueDay}
                    </div>
                    <div>
                      Paga com:{" "}
                      {accounts.find((a) => a.id === account.paymentAccountId)?.name ?? "não definida"}
                    </div>
                  </dl>
                )}
              </div>
            )
          )
        )}
      </div>

      {archived.length > 0 && (
        <details className="mt-4 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          <summary className="text-sm text-slate-300 cursor-pointer">Arquivadas ({archived.length})</summary>
          {archived.map((account) => (
            <div key={account.id} data-testid="account-archived" className="flex items-center justify-between gap-2 pt-2 text-sm">
              <span className="text-slate-300 truncate">{account.name}</span>
              <span className="ml-auto text-slate-400">{formatBRL(account.currentBalance)}</span>
              <ArchiveButton id={account.id} name={account.name} archived />
            </div>
          ))}
        </details>
      )}
    </>
  );
}
