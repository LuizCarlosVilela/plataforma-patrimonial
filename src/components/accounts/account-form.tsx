"use client";

import { MoneyInput } from "@/components/forms/money-input";
import { formatMoney, parseMoney } from "@/lib/masks";
import { useState, useTransition } from "react";
import { createAccount, updateAccount } from "@/server/actions/accounts";
import type { AccountDTO, AccountTypeValue } from "@/lib/account";
import { BankSelect } from "./bank-select";

export const ACCOUNT_TYPE_LABELS: Record<AccountTypeValue, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  CREDIT_CARD: "Cartão de crédito",
  INVESTMENT: "Investimento",
  CASH: "Dinheiro",
  OTHER: "Outro",
};

const CARD_BRANDS = ["Visa", "Mastercard", "Elo", "American Express", "Hipercard", "Outra"];

interface AccountFormProps {
  account?: AccountDTO;
  accounts: AccountDTO[];
  onDone: (account: AccountDTO) => void;
  onCancel: () => void;
  /** Tipo inicial de uma conta nova. */
  defaultType?: AccountTypeValue;
}

export function AccountForm({ account, accounts, onDone, onCancel, defaultType = "CHECKING" }: AccountFormProps) {
  const [name, setName] = useState(account?.name ?? "");
  const [type, setType] = useState<AccountTypeValue>(account?.type ?? defaultType);
  // Saldo de quando o formulário abriu: só a diferença digitada é aplicada.
  const [openedBalance] = useState(account?.currentBalance ?? 0);
  const [balance, setBalance] = useState(formatMoney(openedBalance));
  const [creditLimit, setCreditLimit] = useState(account?.creditLimit != null ? formatMoney(account.creditLimit) : "");
  const [closingDay, setClosingDay] = useState(account?.closingDay?.toString() ?? "");
  const [dueDay, setDueDay] = useState(account?.dueDay?.toString() ?? "");
  const [bankName, setBankName] = useState(account?.bankName ?? "");
  const [brand, setBrand] = useState(account?.brand ?? "");
  const [lastFour, setLastFour] = useState(account?.lastFourDigits ?? "");
  const [paymentAccountId, setPaymentAccountId] = useState(account?.paymentAccountId ?? "");
  const [isBusiness, setIsBusiness] = useState(account?.isBusiness ?? false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isCard = type === "CREDIT_CARD";
  const paymentOptions = accounts.filter((a) => a.type !== "CREDIT_CARD" && a.id !== account?.id);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const value = parseMoney(balance);
    if (!Number.isFinite(value)) {
      setError("Saldo inválido");
      return;
    }
    startTransition(async () => {
      const optionalNumber = (v: string) => (v.trim() ? parseMoney(v) : undefined);
      const input = {
        name,
        type,
        balance: value,
        isBusiness,
        bankName: bankName || undefined,
        ...(isCard && {
          creditLimit: optionalNumber(creditLimit),
          closingDay: optionalNumber(closingDay),
          dueDay: optionalNumber(dueDay),
          brand: brand || undefined,
          lastFourDigits: lastFour || undefined,
          paymentAccountId: paymentAccountId || undefined,
        }),
      };
      const res = account ? await updateAccount(account.id, { ...input, previousBalance: openedBalance }) : await createAccount(input);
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
            {isCard ? "Fatura em aberto (R$)" : "Saldo (R$)"}
          </label>
          <MoneyInput allowNegative
            id="account-balance"
            data-testid="account-balance"
            className={field}
            value={balance}
            onValueChange={setBalance}
            required
          />
        </div>
      </div>
      <div>
        <label htmlFor="account-bank" className="block text-xs text-slate-400 mb-1">
          Banco ou instituição (opcional)
        </label>
        <BankSelect value={bankName} onChange={setBankName} className={field} />
      </div>
      <div>
        <label htmlFor="account-owner" className="block text-xs text-slate-400 mb-1">
          De quem é
        </label>
        <select
          id="account-owner"
          data-testid="account-owner"
          className={field}
          value={isBusiness ? "business" : "personal"}
          onChange={(e) => setIsBusiness(e.target.value === "business")}
        >
          <option value="personal">Pessoal</option>
          <option value="business">Empresa</option>
        </select>
      </div>
      {isCard && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="card-limit" className="block text-xs text-slate-400 mb-1">
              Limite (R$)
            </label>
            <MoneyInput
              id="card-limit"
              data-testid="card-limit"
              className={field}
              value={creditLimit}
              onValueChange={setCreditLimit}
              required
            />
          </div>
          <div>
            <label htmlFor="card-payment" className="block text-xs text-slate-400 mb-1">
              Conta que paga a fatura
            </label>
            <select
              id="card-payment"
              data-testid="card-payment"
              className={field}
              value={paymentAccountId}
              onChange={(e) => setPaymentAccountId(e.target.value)}
            >
              <option value="">Não definida</option>
              {paymentOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="card-closing-day" className="block text-xs text-slate-400 mb-1">
              Dia de fechamento
            </label>
            <input
              id="card-closing-day"
              data-testid="card-closing-day"
              className={field}
              type="number"
              min="1"
              max="31"
              value={closingDay}
              onChange={(e) => setClosingDay(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="card-due-day" className="block text-xs text-slate-400 mb-1">
              Dia de vencimento
            </label>
            <input
              id="card-due-day"
              data-testid="card-due-day"
              className={field}
              type="number"
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="card-brand" className="block text-xs text-slate-400 mb-1">
              Bandeira
            </label>
            <select
              id="card-brand"
              data-testid="card-brand"
              className={field}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              <option value="">Não informada</option>
              {CARD_BRANDS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="card-last-four" className="block text-xs text-slate-400 mb-1">
              4 últimos dígitos
            </label>
            <input
              id="card-last-four"
              data-testid="card-last-four"
              className={field}
              inputMode="numeric"
              maxLength={4}
              value={lastFour}
              onChange={(e) => setLastFour(e.target.value.replace(/\D/g, ""))}
            />
          </div>
        </div>
      )}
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
