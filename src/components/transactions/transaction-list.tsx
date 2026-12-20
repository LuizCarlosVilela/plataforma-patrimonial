"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Check, ChevronDown, Clock, CreditCard, Pencil, Trash2 } from "lucide-react";
import { useEntry } from "@/components/entry/entry-provider";
import { monthLabel } from "@/lib/finance";
import { groupByInvoice, type StatementLine } from "@/lib/invoice-lines";
import { cn, formatBRL } from "@/lib/utils";
import { bulkDeleteTransactions, removeTransactionScoped, setTransactionsPaid } from "@/server/actions/transactions";
import type { TransactionItem } from "@/server/queries/transactions";

function signed(tx: TransactionItem): number {
  if (tx.type === "TRANSFER" || tx.isIgnored) return 0;
  return tx.type === "INCOME" ? tx.amount : -tx.amount;
}

const bulkButton = "px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-200 disabled:opacity-50";

export function TransactionRow({
  tx,
  selected,
  onSelect,
}: {
  tx: TransactionItem;
  selected?: boolean;
  onSelect?: (checked: boolean) => void;
}) {
  const { openEdit } = useEntry();
  const [confirming, setConfirming] = useState(false);
  const [scope, setScope] = useState<"ONE" | "FORWARD" | "ALL">("ONE");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const isCard = tx.account.type === "CREDIT_CARD";

  function run(work: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError("");
    startTransition(async () => {
      const result = await work();
      if (!result.ok) setError(result.error);
    });
  }

  const Icon = tx.type === "INCOME" ? ArrowDownRight : tx.type === "EXPENSE" ? ArrowUpRight : ArrowLeftRight;
  const tone = tx.type === "INCOME" ? "text-emerald-400" : tx.type === "EXPENSE" ? "text-rose-400" : "text-slate-300";

  return (
    <div data-testid="tx-row" className={cn("bg-slate-900/70 border border-slate-800 rounded-xl p-3", tx.isIgnored && "opacity-70")}>
      <div className="flex items-center gap-2 sm:gap-3">
        {onSelect && !tx.isPredicted && (
          <input type="checkbox" aria-label={`Selecionar ${tx.description}`} checked={selected} onChange={(e) => onSelect(e.target.checked)} className="w-4 h-4 shrink-0 accent-[#b08a3e]" />
        )}
        <div
          className={cn("w-9 h-9 shrink-0 rounded-xl hidden sm:flex items-center justify-center bg-slate-800", tone)}
          style={tx.category?.color ? { boxShadow: `inset 0 0 0 2px ${tx.category.color}` } : undefined}
        >
          <Icon className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white truncate">
            {tx.description}
            {tx.installmentTotal && (
              <span data-testid="tx-installment" className="ml-2 text-xs text-slate-400">
                {tx.installmentNumber}/{tx.installmentTotal}
              </span>
            )}
          </p>
          <p className="text-xs text-slate-400 truncate">
            {tx.account.name}
            {tx.transferAccount ? ` → ${tx.transferAccount.name}` : ""}
            {tx.category ? ` • ${tx.category.name}` : ""}
            {tx.recurringRuleId ? " • fixa" : ""}
            {tx.isIgnored ? " • ignorada" : ""}
            {tx.isFavorite ? " • favorito" : ""}
          </p>
          {tx.tags.length > 0 && (
            <p className="flex flex-wrap gap-1 mt-1">
              {tx.tags.map((t) => (
                <span key={t.id} className="px-2 rounded-full border border-slate-700 text-[10px] text-slate-300">{t.name}</span>
              ))}
            </p>
          )}
        </div>
        <span className={cn("text-sm font-semibold shrink-0", tone)}>
          {tx.type === "INCOME" ? "+" : tx.type === "EXPENSE" ? "-" : ""}
          {formatBRL(tx.amount)}
        </span>
      </div>
      {tx.isPredicted ? (
        <p data-testid="tx-predicted" className="mt-1 text-[11px] text-indigo-300">
          <Clock className="inline w-3 h-3 mr-1" />
          Prevista (fixa){tx.invoiceMonth ? ` · fatura de ${monthLabel(tx.invoiceMonth)}` : ""}
        </p>
      ) : (
      <div className="flex flex-wrap items-center justify-end gap-1 mt-1">
        {isCard ? (
          <span className="mr-auto text-[11px] text-slate-400">{tx.invoiceMonth ? `Fatura de ${monthLabel(tx.invoiceMonth)}` : "No cartão"}</span>
        ) : (
          <button
            type="button"
            data-testid="tx-status"
            disabled={pending}
            aria-label={`${tx.isPaid ? "Marcar como pendente" : "Marcar como pago"}: ${tx.description}`}
            onClick={() => run(() => setTransactionsPaid([tx.id], !tx.isPaid))}
            className={cn("mr-auto flex items-center gap-1 px-2 py-1 rounded-full border text-[11px]", tx.isPaid ? "border-emerald-500 text-emerald-400" : "border-slate-700 text-indigo-300")}
          >
            {tx.isPaid ? <Check className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
            {tx.isPaid ? (tx.type === "INCOME" ? "Recebida" : "Paga") : "Pendente"}
          </button>
        )}
        {confirming ? (
          <span className="flex flex-wrap items-center justify-end gap-2 text-sm">
            {(tx.installmentGroupId || tx.recurringRuleId) && (
              <select aria-label="O que excluir" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white">
                <option value="ONE">Só este</option>
                <option value="FORWARD">Este e os próximos</option>
                <option value="ALL">Todos</option>
              </select>
            )}
            <button type="button" disabled={pending} onClick={() => run(() => removeTransactionScoped(tx.id, scope))} className="px-2 py-1 rounded-lg bg-rose-600 text-white disabled:opacity-60">
              {pending ? "Excluindo..." : "Confirmar"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="px-2 py-1 text-slate-300">Cancelar</button>
          </span>
        ) : (
          <>
            <button type="button" aria-label={`Editar ${tx.description}`} onClick={() => openEdit(tx)} className="p-2 text-slate-400 hover:text-white">
              <Pencil className="w-4 h-4" />
            </button>
            <button type="button" aria-label={`Excluir ${tx.description}`} onClick={() => setConfirming(true)} className="p-2 text-slate-400 hover:text-rose-400">
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
    </div>
  );
}

export function TransactionList({ items, grouped = false }: { items: TransactionItem[]; grouped?: boolean }) {
  const [open, setOpen] = useState<string[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  // Só vale o que ainda está na página; previstos não podem ser alterados.
  const lines: StatementLine<TransactionItem>[] = grouped
    ? groupByInvoice(items)
    : items.map((tx) => ({ kind: "tx", key: tx.id, date: tx.date, tx }));
  // Compra escondida numa fatura fechada não é selecionada nem excluída em lote.
  const visible = lines.flatMap((line) => (line.kind === "tx" ? [line.tx] : open.includes(line.key) ? line.items : []));
  const selectable = visible.filter((t) => !t.isPredicted);
  const selected = selection.filter((id) => selectable.some((t) => t.id === id));

  const groups = new Map<string, StatementLine<TransactionItem>[]>();
  for (const line of lines) {
    const day = new Date(line.date).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    // Só a primeira letra maiúscula ("Sexta-feira, 25 de dezembro de 2026").
    const key = day.charAt(0).toUpperCase() + day.slice(1);
    const list = groups.get(key);
    if (list) list.push(line);
    else groups.set(key, [line]);
  }

  function bulk(work: () => Promise<{ ok: false; error: string } | { ok: true; count: number; skippedCard?: number }>, verb: string) {
    setMessage("");
    startTransition(async () => {
      const result = await work();
      if (!result.ok) return setMessage(result.error);
      const skipped = result.skippedCard ? ` ${result.skippedCard} de cartão: pague pela fatura.` : "";
      setMessage(`${result.count} ${verb}.${skipped}`);
      setSelection([]);
      setConfirming(false);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs text-slate-400 mr-auto">
          <input
            type="checkbox"
            data-testid="tx-select-all"
            checked={selected.length > 0 && selected.length === selectable.length}
            onChange={(e) => setSelection(e.target.checked ? selectable.map((t) => t.id) : [])}
            className="w-4 h-4 accent-[#b08a3e]"
          />
          {selected.length ? `${selected.length} selecionada(s)` : "Selecionar todas da página"}
        </label>
        {selected.length > 0 && (
          <div data-testid="tx-bulk" className="flex flex-wrap gap-2">
            <button type="button" className={bulkButton} disabled={pending} onClick={() => bulk(() => setTransactionsPaid(selected, true), "marcada(s) como paga(s)")}>Marcar pagas</button>
            <button type="button" className={bulkButton} disabled={pending} onClick={() => bulk(() => setTransactionsPaid(selected, false), "marcada(s) como pendente(s)")}>Marcar pendentes</button>
            {confirming ? (
              <button type="button" className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs" disabled={pending} onClick={() => bulk(() => bulkDeleteTransactions(selected), "excluída(s)")}>Confirmar exclusão</button>
            ) : (
              <button type="button" className={bulkButton} onClick={() => setConfirming(true)}>Excluir selecionadas</button>
            )}
          </div>
        )}
      </div>
      {message && <p role="status" className="text-sm text-slate-300">{message}</p>}

      {Array.from(groups.entries()).map(([date, dayLines]) => {
        // a linha da fatura fica na data da compra mais recente; o total do dia conta só as daquele dia
        const dayTotal = dayLines
          .flatMap((l) => (l.kind === "tx" ? [l.tx] : l.items.filter((tx) => tx.date.slice(0, 10) === l.date.slice(0, 10))))
          .reduce((sum, tx) => sum + signed(tx), 0);
        return (
          <div key={date} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-xs sm:text-sm font-medium text-slate-300 text-balance">{date}</span>
              <span className={cn("shrink-0 whitespace-nowrap text-sm font-semibold", dayTotal >= 0 ? "text-emerald-400" : "text-rose-400")}>
                {dayTotal > 0 ? "+" : ""}
                {formatBRL(dayTotal)}
              </span>
            </div>
            {dayLines.map((line) => {
              const row = (tx: TransactionItem) => (
                <TransactionRow
                  key={tx.id}
                  tx={tx}
                  selected={selected.includes(tx.id)}
                  onSelect={(checked) => setSelection(checked ? [...selected, tx.id] : selected.filter((id) => id !== tx.id))}
                />
              );
              if (line.kind === "tx") return row(line.tx);
              const expanded = open.includes(line.key);
              return (
                <div key={line.key} data-testid="tx-invoice-group" className="space-y-2">
                  <div className="flex items-center gap-2 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? open.filter((k) => k !== line.key) : [...open, line.key])}
                      className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 text-left"
                    >
                      <CreditCard className="w-4 h-4 shrink-0 text-indigo-400" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-white truncate">Fatura {line.cardName}</span>
                        <span className="block text-xs text-slate-400 truncate">
                          {line.month ? `${monthLabel(line.month)} · ` : ""}
                          {line.items.length} {line.items.length === 1 ? "lançamento" : "lançamentos"}
                        </span>
                      </span>
                      <span className={cn("text-sm font-semibold shrink-0", line.total < 0 ? "text-emerald-400" : "text-rose-400")}>
                        {line.total < 0 ? "+" : "-"}
                        {formatBRL(Math.abs(line.total))}
                      </span>
                      <ChevronDown className={cn("w-4 h-4 shrink-0 text-slate-400", expanded && "rotate-180")} />
                    </button>
                    <Link href={`/cards/${line.cardId}${line.month ? `?month=${line.month}` : ""}`} className="shrink-0 text-xs text-indigo-400 hover:underline">
                      Ver
                    </Link>
                  </div>
                  {expanded && <div className="space-y-2 pl-3 border-l border-slate-800">{line.items.map(row)}</div>}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
