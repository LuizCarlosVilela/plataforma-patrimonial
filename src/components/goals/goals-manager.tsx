"use client";

import { MoneyInput } from "@/components/forms/money-input";
import { formatMoney, parseMoney } from "@/lib/masks";
import { today } from "@/lib/finance";
import { GOAL_TEMPLATES, goalSuggestion } from "@/lib/goal-templates";
import { useState, useTransition } from "react";
import { Plus, Target, Trash2 } from "lucide-react";
import {
  addToGoal,
  createGoal,
  deleteGoal,
  type GoalDTO,
} from "@/server/actions/goals";
import { formatBRL } from "@/lib/utils";

const field =
  "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500";

/** Aporte mensal para atingir a meta até a data alvo (null se não se aplica). */
function monthlyNeeded(goal: GoalDTO): { value: number; months: number } | null {
  if (!goal.targetDate || goal.currentAmount >= goal.targetAmount) return null;
  const [y, m] = goal.targetDate.split("-").map(Number);
  const now = new Date();
  const months = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
  if (months < 1) return null;
  return { value: (goal.targetAmount - goal.currentAmount) / months, months };
}

type AccountOption = { id: string; name: string };

function GoalForm({
  accounts,
  monthlyExpense,
  onDone,
  onCancel,
}: {
  accounts: AccountOption[];
  monthlyExpense: number;
  onDone: (g: GoalDTO) => void;
  onCancel: () => void;
}) {
  const [accountId, setAccountId] = useState("");
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  /** Valor e prazo que o usuário digitou não são trocados pelo modelo. */
  const [typed, setTyped] = useState({ target: false, date: false });
  const suggestion = goalSuggestion(title, today().toISOString().slice(0, 10), monthlyExpense);

  function pick(template: string) {
    const next = goalSuggestion(template, today().toISOString().slice(0, 10), monthlyExpense);
    setTitle(template);
    if (!typed.target) setTarget(next ? formatMoney(next.target) : "");
    if (!typed.date) setDate(next?.date ?? "");
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const value = parseMoney(target);
    if (!Number.isFinite(value)) {
      setError("Valor alvo inválido");
      return;
    }
    startTransition(async () => {
      const res = await createGoal({ title, targetAmount: value, targetDate: date, accountId: accountId || undefined });
      if (res.ok) onDone(res.goal);
      else setError(res.error);
    });
  }

  return (
    <form
      onSubmit={submit}
      className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3 mb-4"
    >
      <div>
        <span className="block text-xs text-slate-400 mb-1">Modelo</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Modelos de meta">
          {["", ...GOAL_TEMPLATES.map((g) => g.title)].map((t) => (
            <button
              key={t || "custom"}
              type="button"
              aria-pressed={title === t}
              onClick={() => pick(t)}
              className={`px-3 py-1.5 rounded-full border text-xs ${title === t ? "border-indigo-500 bg-indigo-600" : "border-slate-700 text-slate-300"}`}
            >
              {t || "Personalizada"}
            </button>
          ))}
        </div>
        {suggestion && <p data-testid="goal-hint" className="text-xs text-slate-400 mt-2">{suggestion.hint}</p>}
      </div>
      <div>
        <label htmlFor="goal-title" className="block text-xs text-slate-400 mb-1">
          Título
        </label>
        <input
          id="goal-title"
          data-testid="goal-title"
          className={field}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={100}
          required
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="goal-target" className="block text-xs text-slate-400 mb-1">
            Valor alvo (R$)
          </label>
          <MoneyInput
            id="goal-target"
            data-testid="goal-target"
            className={field}
            value={target}
            onValueChange={(v) => {
              setTarget(v);
              setTyped((t) => ({ ...t, target: v !== "" }));
            }}
            required
          />
        </div>
        <div>
          <label htmlFor="goal-date" className="block text-xs text-slate-400 mb-1">
            Data alvo (opcional)
          </label>
          <input
            id="goal-date"
            data-testid="goal-date"
            className={field}
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setTyped((t) => ({ ...t, date: e.target.value !== "" }));
            }}
          />
        </div>
      </div>
      <div>
        <label htmlFor="goal-account" className="block text-xs text-slate-400 mb-1">
          Acompanhar o saldo de uma conta (opcional)
        </label>
        <select
          id="goal-account"
          data-testid="goal-account"
          className={field}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          <option value="">Não, vou registrar aportes</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" data-testid="goal-error" className="text-sm text-rose-400">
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
          data-testid="goal-save"
          disabled={pending}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium"
        >
          {pending ? "Salvando..." : "Salvar"}
        </button>
      </div>
    </form>
  );
}

function GoalItem({
  goal,
  onChange,
  onRemove,
}: {
  goal: GoalDTO;
  onChange: (g: GoalDTO) => void;
  onRemove: (id: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const progress =
    goal.targetAmount > 0
      ? Math.min(Math.round((goal.currentAmount / goal.targetAmount) * 100), 100)
      : 0;
  const completed = goal.status === "COMPLETED";
  const needed = monthlyNeeded(goal);

  function contribute(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const value = parseMoney(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Informe um valor maior que zero");
      return;
    }
    startTransition(async () => {
      const res = await addToGoal(goal.id, value);
      if (res.ok) {
        onChange(res.goal);
        setAmount("");
      } else setError(res.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const res = await deleteGoal(goal.id);
      if (res.ok) onRemove(goal.id);
      else setError(res.error);
    });
  }

  return (
    <div
      data-testid="goal-item"
      className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-white truncate">{goal.title}</p>
          {goal.targetDate && (
            <p className="text-xs text-slate-400">
              Até {new Date(`${goal.targetDate}T00:00:00`).toLocaleDateString("pt-BR")}
              {!completed && goal.targetDate < new Date().toLocaleDateString("en-CA") && (
                <span className="ml-2 text-rose-400">vencida</span>
              )}
            </p>
          )}
        </div>
        {confirming ? (
          <span className="flex items-center gap-2 text-sm shrink-0">
            <button
              type="button"
              data-testid="goal-delete-confirm"
              disabled={pending}
              onClick={remove}
              className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-60"
            >
              Confirmar
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="px-2 py-1 text-slate-300 hover:text-white"
            >
              Cancelar
            </button>
          </span>
        ) : (
          <button
            type="button"
            data-testid="goal-delete"
            aria-label={`Excluir ${goal.title}`}
            onClick={() => setConfirming(true)}
            className="p-2 text-slate-400 hover:text-rose-400 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="text-slate-300">
            {formatBRL(goal.currentAmount)} de {formatBRL(goal.targetAmount)}
          </span>
          <span data-testid="goal-progress" className="font-bold text-white">
            {progress}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 w-full bg-slate-800 rounded-full overflow-hidden"
        >
          <div
            className={`h-full rounded-full ${completed ? "bg-emerald-500" : "bg-indigo-500"}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        {needed && (
          <p data-testid="goal-monthly" className="text-xs text-slate-400 mt-1">
            Aporte {formatBRL(needed.value)} por mês durante {needed.months} {needed.months === 1 ? "mês" : "meses"}
          </p>
        )}
        {completed && <p className="text-xs text-emerald-400 mt-1">Meta concluída</p>}
      </div>

      {goal.accountName ? (
        <p className="text-xs text-slate-400">Acompanha o saldo da conta {goal.accountName}</p>
      ) : (
      <form onSubmit={contribute} className="flex gap-2">
        <MoneyInput
          data-testid="goal-contribute-amount"
          aria-label="Valor do aporte"
          className={field}
          placeholder="Valor do aporte"
          value={amount}
          onValueChange={setAmount}
        />
        <button
          type="submit"
          data-testid="goal-contribute"
          disabled={pending}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-medium shrink-0"
        >
          {pending ? "..." : "Aportar"}
        </button>
      </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function GoalsManager({ initialGoals, accounts, monthlyExpense = 0 }: { initialGoals: GoalDTO[]; accounts: AccountOption[]; monthlyExpense?: number }) {
  const [goals, setGoals] = useState<GoalDTO[]>(initialGoals);
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<"open" | "done">("open");
  const [order, setOrder] = useState<"recent" | "date" | "progress">("recent");

  const shown = goals.filter((g) => (g.status === "COMPLETED") === (tab === "done"));
  if (order === "date") shown.sort((a, b) => (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"));
  if (order === "progress") shown.sort((a, b) => b.currentAmount / b.targetAmount - a.currentAmount / a.targetAmount);

  return (
    <>
      <div className="flex items-center justify-between mb-6 gap-2">
        <h1 className="text-xl font-bold text-white">Minhas Metas</h1>
        <button
          type="button"
          data-testid="goal-new"
          onClick={() => setCreating(true)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-2 px-4 rounded-xl font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Nova Meta
        </button>
      </div>

      {creating && (
        <GoalForm
          accounts={accounts}
          monthlyExpense={monthlyExpense}
          onCancel={() => setCreating(false)}
          onDone={(g) => {
            setGoals((prev) => [g, ...prev]);
            setTab(g.status === "COMPLETED" ? "done" : "open");
            setCreating(false);
          }}
        />
      )}

      {goals.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 mb-3">
          {([["open", "Em andamento"], ["done", "Concluídas"]] as const).map(([id, text]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-lg text-sm ${tab === id ? "bg-indigo-600" : "text-slate-400"}`}>
              {text} ({goals.filter((g) => (g.status === "COMPLETED") === (id === "done")).length})
            </button>
          ))}
          <select aria-label="Ordenar metas" value={order} onChange={(e) => setOrder(e.target.value as typeof order)} className="ml-auto bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white">
            <option value="recent">Mais recentes</option>
            <option value="date">Prazo</option>
            <option value="progress">Progresso</option>
          </select>
        </div>
      )}

      <div className="space-y-3">
        {goals.length === 0 && !creating ? (
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-8 text-center">
            <Target className="w-16 h-16 mx-auto text-slate-600 mb-4" />
            <h3 className="text-lg font-medium text-white mb-1">Nenhuma meta cadastrada</h3>
            <p className="text-slate-400 text-sm mb-4">Defina objetivos e acompanhe seu progresso</p>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="text-indigo-400 hover:underline text-sm"
            >
              Criar primeira meta
            </button>
          </div>
        ) : (
          shown.map((goal) => (
            <GoalItem
              key={goal.id}
              goal={goal}
              onChange={(g) => setGoals((prev) => prev.map((x) => (x.id === g.id ? g : x)))}
              onRemove={(id) => setGoals((prev) => prev.filter((x) => x.id !== id))}
            />
          ))
        )}
      </div>
    </>
  );
}
