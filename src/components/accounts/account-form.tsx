"use client";

import { useState, useTransition } from "react";
import {
  createAccount,
  updateAccount,
  type AccountDTO,
  type AccountTypeValue,
} from "@/server/actions/accounts";

export const ACCOUNT_TYPE_LABELS: Record<AccountTypeValue, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  CREDIT_CARD: "Cartão de crédito",
  INVESTMENT: "Investimento",
  CASH: "Dinheiro",
  OTHER: "Outro",
};

interface AccountFormProps {
  account?: AccountDTO;
  onDone: (account: AccountDTO) => void;
  onCancel: () => void;
}

export function AccountForm({ account, onDone, onCancel }: AccountFormProps) {
  const [name, setName] = useState(account?.name ?? "");
  const [type, setType] = useState<AccountTypeValue>(account?.type ?? "CHECKING");
  const [balance, setBalance] = useState(account ? String(account.currentBalance) : "0");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const value = Number(balance.replace(",", "."));
    if (!Number.isFinite(value)) {
      setError("Saldo inválido");
      return;
    }
    startTransition(async () => {
      const input = { name, type, balance: value };
      const res = account ? await updateAccount(account.id, input) : await createAccount(input);
      if (res.ok) onDone(res.account);
      else setError(res.error);
    });
  }

  const field =
    "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500";

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
    >
      <div>
        <label htmlFor="account-name" className="block text-xs text-slate-400 mb-1">
          Nome
        </label>
        <input
          id="account-name"
          data-testid="account-name"
          className={field}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          required
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="account-type" className="block text-xs text-slate-400 mb-1">
            Tipo
          </label>
          <select
            id="account-type"
            data-testid="account-type"
            className={field}
            value={type}
            onChange={(e) => setType(e.target.value as AccountTypeValue)}
          >
            {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountTypeValue[]).map((t) => (
              <option key={t} value={t}>
                {ACCOUNT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="account-balance" className="block text-xs text-slate-400 mb-1">
            Saldo (R$)
          </label>
          <input
            id="account-balance"
            data-testid="account-balance"
            className={field}
            type="number"
            step="0.01"
            inputMode="decimal"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            required
          />
        </div>
      </div>
      {error && (
        <p role="alert" data-testid="account-error" className="text-sm text-rose-400">
          {error}
        </p>
      )}
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="px-4 py-2 text-sm text-slate-300 hover:text-white"
        >
          Cancelar
        </button>
        <button
          type="submit"
          data-testid="account-save"
          disabled={pending}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium"
        >
          {pending ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}
