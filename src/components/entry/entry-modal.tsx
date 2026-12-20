"use client";

import { useState, useTransition } from "react";
import { MoneyInput } from "@/components/forms/money-input";
import { monthLabel, shiftMonth, today } from "@/lib/finance";
import { invoiceChoice, invoiceMonthFor } from "@/lib/invoice";
import { formatMoney, parseMoney } from "@/lib/masks";
import { cn } from "@/lib/utils";
import { setFavorite } from "@/server/actions/favorites";
import { addTransaction, updateTransaction } from "@/server/actions/transactions";
import type { TransactionItem } from "@/server/queries/transactions";
import { ModalShell } from "./modal-shell";
import type { EntryData, EntryFavorite, EntryKind, EntryPreset } from "./types";

const field =
  "w-full min-w-0 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";
const label = "block text-xs font-medium text-slate-400 mb-1.5";
const check = "flex items-center gap-2 text-sm text-slate-300";

const KINDS: { id: EntryKind; label: string; title: string }[] = [
  { id: "EXPENSE", label: "Despesa", title: "Nova despesa" },
  { id: "INCOME", label: "Receita", title: "Nova receita" },
  { id: "CARD", label: "Cartão", title: "Nova despesa no cartão" },
  { id: "TRANSFER", label: "Transferência", title: "Nova transferência" },
];

const chip = (active: boolean) =>
  cn(
    "px-3 py-1.5 rounded-full border text-xs",
    active ? "border-indigo-500 bg-indigo-600 font-semibold" : "border-slate-700 text-slate-300",
  );

const iso = (date: Date) => date.toISOString().slice(0, 10);

interface Props {
  data: EntryData;
  initialKind: EntryKind;
  preset?: EntryPreset;
  /** Lançamento em edição. */
  editing?: TransactionItem;
  onClose: () => void;
}

export function EntryModal({ data, initialKind, preset, editing, onClose }: Props) {
  const todayIso = iso(today());
  const yesterdayIso = iso(new Date(today().getTime() - 86_400_000));

  const template = preset?.favorite;
  const [kind, setKind] = useState<EntryKind>(
    editing
      ? editing.type === "TRANSFER" ? "TRANSFER" : editing.account.type === "CREDIT_CARD" ? "CARD" : editing.type
      : (template?.kind ?? initialKind),
  );
  const [amount, setAmount] = useState(editing ? formatMoney(editing.amount) : template ? formatMoney(template.amount) : "");
  const [description, setDescription] = useState(editing?.description ?? template?.description ?? "");
  const [date, setDate] = useState(editing ? editing.date.slice(0, 10) : todayIso);
  const [accountId, setAccountId] = useState(editing?.account.id ?? template?.accountId ?? preset?.accountId ?? "");
  const [destinationId, setDestinationId] = useState(
    editing?.transferAccount?.id ?? data.accounts.find((a) => a.id === template?.destinationId)?.id ?? "",
  );
  const [categoryId, setCategoryId] = useState(
    // favorito com categoria arquivada ou excluída entra sem categoria, como nos atalhos do formulário
    editing?.categoryId ?? data.categories.find((c) => c.id === template?.categoryId)?.id ?? "",
  );
  const [isPaid, setIsPaid] = useState(editing?.isPaid ?? true);
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const [repeat, setRepeat] = useState(false);
  const [split, setSplit] = useState(false);
  const [count, setCount] = useState("2");
  const [period, setPeriod] = useState<"WEEKLY" | "MONTHLY" | "YEARLY">("MONTHLY");
  const [amountMode, setAmountMode] = useState<"TOTAL" | "EACH">("TOTAL");
  const [tagIds, setTagIds] = useState<string[]>(editing?.tags.map((t) => t.id) ?? template?.tagIds ?? []);
  const [notes, setNotes] = useState(editing?.notes ?? template?.notes ?? "");
  const [ignored, setIgnored] = useState(editing?.isIgnored ?? template?.isIgnored ?? false);
  const [favorite, setIsFavorite] = useState(editing?.isFavorite ?? false);
  const [scope, setScope] = useState<"ONE" | "FORWARD" | "ALL">("ONE");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const isCard = kind === "CARD";
  const isTransfer = kind === "TRANSFER";
  const type = kind === "CARD" ? "EXPENSE" : kind;
  const series = Boolean(editing && (editing.installmentGroupId || editing.recurringRuleId));

  const accounts = data.accounts.filter((a) => (a.type === "CREDIT_CARD") === isCard);
  // Conta arquivada continua aparecendo no lançamento que já está nela.
  const missing = editing && editing.account.id === accountId && !accounts.some((a) => a.id === accountId);
  const categories = data.categories.filter((c) => !c.kind || c.kind === (type === "INCOME" ? "INCOME" : "EXPENSE"));
  const roots = categories.filter((c) => !c.parentId || !categories.some((p) => p.id === c.parentId));
  const card = isCard ? data.accounts.find((a) => a.id === accountId) : undefined;
  const autoMonth = card && date ? invoiceMonthFor(new Date(`${date}T00:00:00Z`), card.closingDay, card.dueDay) : "";
  const moved = editing
    ? date !== editing.date.slice(0, 10) || accountId !== editing.account.id
    : date !== todayIso || accountId !== (preset?.accountId ?? "");
  const invoice = invoiceChoice(pickedMonth, editing ? editing.invoiceMonth : preset?.invoiceMonth, moved, Boolean(editing));
  const invoiceMonth = invoice.value;
  const months = autoMonth ? Array.from({ length: 8 }, (_, i) => shiftMonth(autoMonth, i - 2)) : [];
  if (invoiceMonth && !months.includes(invoiceMonth)) months.unshift(invoiceMonth);

  function changeKind(next: EntryKind) {
    setKind(next);
    if ((next === "CARD") !== isCard) setAccountId("");
    setCategoryId("");
    setError("");
  }

  function applyFavorite(f: EntryFavorite) {
    setKind(f.kind);
    setAmount(formatMoney(f.amount));
    setDescription(f.description);
    setAccountId(data.accounts.some((a) => a.id === f.accountId) ? f.accountId : "");
    setDestinationId(f.destinationId ?? "");
    setCategoryId(data.categories.some((c) => c.id === f.categoryId) ? (f.categoryId ?? "") : "");
    setTagIds(f.tagIds);
    setNotes(f.notes ?? "");
    setIgnored(f.isIgnored);
    setPickedMonth(null);
    setError("");
    setMessage("");
  }

  function save(another: boolean) {
    setError("");
    setMessage("");
    const value = parseMoney(amount);
    if (!Number.isFinite(value) || value <= 0) return setError("Informe um valor maior que zero");
    if (!description.trim()) return setError("Informe a descrição");
    if (!accountId) return setError(isCard ? "Escolha o cartão" : "Escolha a conta");
    if (isTransfer && !destinationId) return setError("Escolha a conta de destino");
    if (!date) return setError("Informe a data");
    const parcels = Number(count);
    if (split && !(Number.isInteger(parcels) && parcels >= 2 && parcels <= 360)) {
      return setError("Informe de 2 a 360 parcelas");
    }

    const base = {
      accountId,
      type,
      amount: value,
      description: description.trim(),
      date,
      categoryId: isTransfer ? null : categoryId || null,
      transferAccountId: isTransfer ? destinationId : null,
      notes: notes.trim() || null,
      isIgnored: ignored,
      tagIds,
      ...(isCard ? (invoice.send !== undefined ? { invoiceMonth: invoice.send } : {}) : { isPaid }),
    };

    startTransition(async () => {
      try {
        const result = editing
          ? await updateTransaction(
              editing.id,
              // Valor não alterado não é copiado para o resto da série (parcelas e meses podem diferir).
              series && scope !== "ONE" && value === editing.amount ? { ...base, amount: undefined } : base,
              series ? scope : "ONE",
            )
          : await addTransaction({
              ...base,
              repeatMonthly: repeat && !isTransfer,
              installments: split && !isTransfer ? { count: parcels, period, amountMode } : undefined,
            });
        if (!result.ok) return setError(result.error);
        // O lançamento já está salvo: falha ao marcar o favorito não pode levar a salvar de novo.
        if (favorite !== (editing?.isFavorite ?? false)) {
          const id = editing ? editing.id : "id" in result ? result.id : "";
          await setFavorite(id, favorite).catch(() => undefined);
        }
        if (!another) return onClose();
        setAmount("");
        setDescription("");
        setNotes("");
        setRepeat(false);
        setSplit(false);
        setIsPaid(true);
        setIgnored(false);
        setTagIds([]);
        setIsFavorite(false);
        setMessage("Lançamento salvo. Preencha o próximo.");
      } catch {
        setError("Não foi possível salvar. Tente novamente.");
      }
    });
  }

  const title = editing ? "Editar lançamento" : KINDS.find((k) => k.id === kind)!.title;

  return (
    <ModalShell title={title} onClose={onClose}>
      <form
        noValidate
        className="p-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save(false);
        }}
      >
        {!editing && (
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="Tipo de lançamento">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                data-testid={`tx-kind-${k.id}`}
                aria-pressed={kind === k.id}
                onClick={() => changeKind(k.id)}
                className={cn("rounded-xl py-2 text-[11px] sm:text-xs border", kind === k.id ? "border-indigo-500 bg-indigo-600 font-semibold" : "border-slate-800 text-slate-300")}
              >
                {k.label}
              </button>
            ))}
          </div>
        )}

        {!editing && data.favorites.length > 0 && (
          <div>
            <span className={label}>Favoritos</span>
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Favoritos">
              {data.favorites.map((f) => (
                <button key={f.id} type="button" data-testid="tx-favorite-option" onClick={() => applyFavorite(f)} className={cn(chip(false), "shrink-0 max-w-48 truncate")}>
                  {f.description} · R$ {formatMoney(f.amount)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className={label} htmlFor="tx-amount">Valor (R$)</label>
          <MoneyInput id="tx-amount" data-testid="tx-amount" value={amount} onValueChange={setAmount} className={cn(field, "text-xl font-semibold")} />
        </div>

        {!isCard && (
          <label className={check}>
            <input type="checkbox" data-testid="tx-paid" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
            {kind === "INCOME" ? "Recebida" : isTransfer ? "Efetuada" : "Foi paga"}
          </label>
        )}

        <div>
          <label className={label} htmlFor="tx-date">Data</label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={chip(date === todayIso)} onClick={() => setDate(todayIso)}>Hoje</button>
            <button type="button" className={chip(date === yesterdayIso)} onClick={() => setDate(yesterdayIso)}>Ontem</button>
            <input id="tx-date" type="date" data-testid="tx-date" aria-label="Outra data" value={date} onChange={(e) => setDate(e.target.value)} className={cn(field, "flex-1 w-auto")} />
          </div>
        </div>

        <div>
          <label className={label} htmlFor="tx-description">Descrição</label>
          <input id="tx-description" data-testid="tx-description" value={description} maxLength={255} onChange={(e) => setDescription(e.target.value)} className={field} placeholder="Ex.: Supermercado, Salário" />
        </div>

        <div>
          <label className={label} htmlFor="tx-account">{isCard ? "Cartão" : isTransfer ? "Conta de origem" : "Conta"}</label>
          <select id="tx-account" data-testid="tx-account" value={accountId} onChange={(e) => setAccountId(e.target.value)} className={field}>
            <option value="">{isCard ? "Selecione um cartão" : "Selecione uma conta"}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
            {missing && <option value={accountId}>{editing!.account.name}</option>}
          </select>
          {accounts.length === 0 && !missing && (
            <p className="text-xs text-slate-400 mt-1">{isCard ? "Cadastre um cartão em Contas." : "Cadastre uma conta em Contas."}</p>
          )}
        </div>

        {isTransfer && (
          <div>
            <label className={label} htmlFor="tx-destination">Conta de destino</label>
            <select id="tx-destination" data-testid="tx-destination" value={destinationId} onChange={(e) => setDestinationId(e.target.value)} className={field}>
              <option value="">Selecione uma conta</option>
              {accounts.filter((a) => a.id !== accountId).map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
        )}

        {isCard && (
          <div>
            <label className={label} htmlFor="tx-invoice">Fatura</label>
            <select id="tx-invoice" data-testid="tx-invoice" value={invoiceMonth} onChange={(e) => setPickedMonth(e.target.value)} className={field} disabled={!card && !invoiceMonth}>
              <option value="">{autoMonth ? `Pela data (${monthLabel(autoMonth)})` : "Escolha o cartão"}</option>
              {months.map((m) => (
                <option key={m} value={m}>{monthLabel(m)}</option>
              ))}
            </select>
          </div>
        )}

        {!isTransfer && (
          <div>
            <label className={label} htmlFor="tx-category">Categoria</label>
            <select id="tx-category" data-testid="tx-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={field}>
              <option value="">Sem categoria</option>
              {roots.map((root) => [
                <option key={root.id} value={root.id}>{root.name}</option>,
                ...categories.filter((c) => c.parentId === root.id).map((c) => (
                  <option key={c.id} value={c.id}>{`— ${c.name}`}</option>
                )),
              ])}
              {categoryId && !categories.some((c) => c.id === categoryId) && (
                <option value={categoryId}>{editing?.category?.name ?? "Categoria atual"}</option>
              )}
            </select>
          </div>
        )}

        {!editing && !isTransfer && (
          <div className="space-y-2">
            <label className={check}>
              <input type="checkbox" data-testid="tx-repeat" checked={repeat} onChange={(e) => { setRepeat(e.target.checked); if (e.target.checked) setSplit(false); }} />
              {kind === "INCOME" ? "Receita fixa (repete todo mês)" : "Despesa fixa (repete todo mês)"}
            </label>
            <label className={check}>
              <input type="checkbox" data-testid="tx-split" checked={split} onChange={(e) => { setSplit(e.target.checked); if (e.target.checked) setRepeat(false); }} />
              Repetir em parcelas
            </label>
            {split && (
              <div className="grid grid-cols-2 gap-2">
                <label className={label}>
                  Número de vezes
                  <input data-testid="tx-count" type="number" inputMode="numeric" min={2} max={360} value={count} onChange={(e) => setCount(e.target.value)} className={cn(field, "mt-1")} />
                </label>
                <label className={label}>
                  Período
                  <select data-testid="tx-period" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)} className={cn(field, "mt-1")}>
                    <option value="MONTHLY">Meses</option>
                    <option value="WEEKLY">Semanas</option>
                    <option value="YEARLY">Anos</option>
                  </select>
                </label>
                <select data-testid="tx-amount-mode" aria-label="Como dividir o valor" value={amountMode} onChange={(e) => setAmountMode(e.target.value as typeof amountMode)} className={cn(field, "col-span-2")}>
                  <option value="TOTAL">O valor é o total (dividir)</option>
                  <option value="EACH">O valor é de cada parcela</option>
                </select>
              </div>
            )}
          </div>
        )}

        <label className={check}>
          <input type="checkbox" data-testid="tx-favorite" checked={favorite} onChange={(e) => setIsFavorite(e.target.checked)} />
          Salvar como favorito
        </label>

        <details open={Boolean(editing && (editing.notes || editing.tags.length || editing.isIgnored))}>
          <summary className="text-sm text-indigo-400 cursor-pointer" data-testid="tx-more">Mais detalhes</summary>
          <div className="space-y-4 pt-3">
            <div>
              <span className={label}>Tags</span>
              {data.tags.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhuma tag. Crie em Mais &gt; Tags.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {data.tags.map((t) => {
                    const on = tagIds.includes(t.id);
                    return (
                      <button key={t.id} type="button" aria-pressed={on} className={chip(on)} onClick={() => setTagIds(on ? tagIds.filter((x) => x !== t.id) : [...tagIds, t.id])}>
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <label className={label} htmlFor="tx-notes">Observação</label>
              <textarea id="tx-notes" data-testid="tx-notes" value={notes} maxLength={2000} rows={2} onChange={(e) => setNotes(e.target.value)} className={cn(field, "resize-none")} />
            </div>
            <label className={check}>
              <input type="checkbox" data-testid="tx-ignore" checked={ignored} onChange={(e) => setIgnored(e.target.checked)} />
              Ignorar nos totais e relatórios
            </label>
          </div>
        </details>

        {series && (
          <div>
            <label className={label} htmlFor="tx-scope">Aplicar a alteração em</label>
            <select id="tx-scope" data-testid="tx-scope" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)} className={field}>
              <option value="ONE">Só este lançamento</option>
              <option value="FORWARD">Este e os próximos</option>
              <option value="ALL">Todos</option>
            </select>
          </div>
        )}

        {error && <p role="alert" data-testid="tx-error" className="text-sm text-rose-400">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-400">{message}</p>}

        <div className="flex flex-col-reverse sm:flex-row gap-2">
          {!editing && (
            <button type="button" data-testid="tx-save-new" disabled={pending} onClick={() => save(true)} className="flex-1 border border-slate-700 text-slate-200 py-3 rounded-xl text-sm font-medium disabled:opacity-60">
              Salvar e criar nova
            </button>
          )}
          <button type="submit" data-testid="tx-save" disabled={pending} className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 py-3 rounded-xl font-medium text-sm">
            {pending ? "Salvando..." : "Salvar"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
