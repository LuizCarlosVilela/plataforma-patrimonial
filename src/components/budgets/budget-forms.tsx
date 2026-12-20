"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { MoneyInput } from "@/components/forms/money-input";
import { fieldClass } from "@/lib/form";
import { formatMoney, parseMoney } from "@/lib/masks";
import { copyBudgets, deleteBudget, saveBudget } from "@/server/actions/budgets";

export function BudgetForm({ month, categories }: { month: string; categories: { id: string; name: string }[] }) {
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form
      noValidate
      data-testid="budget-form"
      className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const value = parseMoney(amount);
        if (!categoryId) return setError("Escolha a categoria");
        if (!Number.isFinite(value) || value <= 0) return setError("Informe um valor maior que zero");
        setError("");
        startTransition(async () => {
          const result = await saveBudget({ categoryId, month, amount: value });
          if (!result.ok) return setError(result.error);
          setCategoryId("");
          setAmount("");
        });
      }}
    >
      <h2 className="text-sm font-semibold text-slate-200">Novo orçamento</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select aria-label="Categoria do orçamento" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={fieldClass}>
          <option value="">Categoria</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <MoneyInput aria-label="Valor do orçamento" placeholder="Valor planejado" value={amount} onValueChange={setAmount} className={fieldClass} />
      </div>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      <button type="submit" disabled={pending} className="px-4 py-2 rounded-xl bg-indigo-600 text-sm font-medium disabled:opacity-60">
        {pending ? "Salvando..." : "Salvar orçamento"}
      </button>
    </form>
  );
}

export function BudgetActions({ id, categoryId, month, amount, name }: { id: string; categoryId: string; month: string; amount: number; name: string }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run(work: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError("");
    startTransition(async () => {
      const result = await work();
      if (result.ok) setMode("view");
      else setError(result.error);
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
      {error && <span role="alert" className="text-rose-400">{error}</span>}
      {mode === "view" && (
        <>
          <button type="button" aria-label={`Editar orçamento de ${name}`} className="p-2 text-slate-400" onClick={() => { setValue(formatMoney(amount)); setMode("edit"); }}>
            <Pencil className="w-4 h-4" />
          </button>
          <button type="button" aria-label={`Excluir orçamento de ${name}`} className="p-2 text-slate-400 hover:text-rose-400" onClick={() => setMode("delete")}>
            <Trash2 className="w-4 h-4" />
          </button>
        </>
      )}
      {mode === "edit" && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveBudget({ categoryId, month, amount: parseMoney(value) }));
          }}
        >
          <MoneyInput aria-label="Novo valor" value={value} onValueChange={setValue} className={fieldClass} />
          <button type="submit" disabled={pending} className="px-3 rounded-lg bg-indigo-600">Salvar</button>
        </form>
      )}
      {mode === "delete" && (
        <button type="button" disabled={pending} className="px-2 py-1 rounded-lg bg-rose-600 text-white" onClick={() => run(() => deleteBudget(id))}>
          Confirmar
        </button>
      )}
      {mode !== "view" && (
        <button type="button" className="px-2 py-1 text-slate-300" onClick={() => setMode("view")}>Cancelar</button>
      )}
    </div>
  );
}

export function CopyBudgets({ from, to }: { from: string; to: string }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-200"
        onClick={() =>
          startTransition(async () => {
            const result = await copyBudgets(from, to);
            setMessage(result.ok ? `${result.count} orçamento(s) copiado(s).` : result.error);
          })
        }
      >
        Copiar do mês anterior
      </button>
      {message && <span role="status" className="text-xs text-slate-300">{message}</span>}
    </div>
  );
}
