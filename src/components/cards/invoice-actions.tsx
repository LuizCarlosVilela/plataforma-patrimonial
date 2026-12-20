"use client";

import { useState, useTransition } from "react";
import { MoneyInput } from "@/components/forms/money-input";
import { today } from "@/lib/finance";
import { fieldClass } from "@/lib/form";
import { formatMoney, parseMoney } from "@/lib/masks";
import { formatBRL } from "@/lib/utils";
import { setAccountArchived } from "@/server/actions/accounts";
import { payInvoice, undoInvoicePayment } from "@/server/actions/invoices";

export function PayInvoice({
  cardId,
  month,
  remaining,
  defaultAccountId,
  accounts,
}: {
  cardId: string;
  month: string;
  remaining: number;
  defaultAccountId: string | null;
  accounts: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button
        type="button"
        data-testid="invoice-pay"
        onClick={() => {
          setAmount(formatMoney(remaining));
          setAccountId(accounts.some((a) => a.id === defaultAccountId) ? defaultAccountId! : (accounts[0]?.id ?? ""));
          setPaidAt(today().toISOString().slice(0, 10));
          setError("");
          setOpen(true);
        }}
        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium"
      >
        Pagar fatura
      </button>
    );
  }

  return (
    <form
      noValidate
      className="w-full space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const value = parseMoney(amount);
        if (!Number.isFinite(value) || value <= 0) return setError("Informe um valor maior que zero");
        if (!accountId) return setError("Escolha a conta que vai pagar");
        setError("");
        startTransition(async () => {
          const result = await payInvoice({ cardId, month, accountId, amount: value, paidAt: paidAt || undefined });
          if (result.ok) setOpen(false);
          else setError(result.error);
        });
      }}
    >
      <p className="text-xs text-slate-400">Falta pagar {formatBRL(remaining)}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <MoneyInput data-testid="pay-amount" aria-label="Valor do pagamento" value={amount} onValueChange={setAmount} className={fieldClass} />
        <select data-testid="pay-account" aria-label="Conta de pagamento" value={accountId} onChange={(e) => setAccountId(e.target.value)} className={fieldClass}>
          <option value="">Conta de pagamento</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <input type="date" aria-label="Data do pagamento" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className={`${fieldClass} min-w-0`} />
      </div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={() => setOpen(false)} className="px-3 py-2 text-sm text-slate-300">Cancelar</button>
        <button type="submit" data-testid="pay-confirm" disabled={pending} className="px-4 py-2 rounded-xl bg-indigo-600 text-sm font-medium disabled:opacity-60">
          {pending ? "Pagando..." : "Confirmar pagamento"}
        </button>
      </div>
    </form>
  );
}

export function UndoPayment({ paymentId }: { paymentId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <span className="flex items-center gap-2 text-xs">
      {error && <span role="alert" className="text-rose-400">{error}</span>}
      <button
        type="button"
        data-testid="invoice-undo"
        disabled={pending}
        onClick={() => {
          if (!confirming) return setConfirming(true);
          startTransition(async () => {
            const result = await undoInvoicePayment(paymentId);
            if (!result.ok) setError(result.error);
          });
        }}
        className="px-2 py-1 rounded-lg border border-slate-700 text-slate-200 disabled:opacity-60"
      >
        {confirming ? "Confirmar estorno" : "Desfazer"}
      </button>
    </span>
  );
}

export function ArchiveButton({ id, archived, name }: { id: string; archived: boolean; name: string }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-label={`${archived ? "Reativar" : "Arquivar"} ${name}`}
        onClick={() =>
          startTransition(async () => {
            const result = await setAccountArchived(id, !archived);
            if (!result.ok) setError(result.error);
          })
        }
        className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200 disabled:opacity-60"
      >
        {archived ? "Reativar" : "Arquivar"}
      </button>
      {error && <span role="alert" className="text-xs text-rose-400">{error}</span>}
    </>
  );
}
