"use client";

import { useActionState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormState } from "@/lib/form";
import { cn } from "@/lib/utils";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

export function ActionForm({
  action,
  submitLabel,
  testId,
  className,
  children,
}: {
  action: Action;
  submitLabel: string;
  testId?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      action={formAction}
      data-testid={testId}
      className={cn("bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3", className)}
    >
      {children}
      {state.error && (
        <p role="alert" className="text-sm text-rose-400">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="text-sm text-emerald-400">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium"
      >
        {pending && <Loader2 className="w-4 h-4 animate-spin" />}
        {submitLabel}
      </button>
    </form>
  );
}

/** Exclusão com confirmação inline (sem window.confirm). */
export function DeleteButton({ action, id, label }: { action: Action; id: string; label: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(action, {});

  if (!confirming) {
    return (
      <button
        type="button"
        aria-label={`Excluir ${label}`}
        onClick={() => setConfirming(true)}
        className="p-2 text-slate-400 hover:text-rose-400 shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    );
  }
  return (
    <form action={formAction} className="flex items-center gap-2 text-sm shrink-0">
      <input type="hidden" name="id" value={id} />
      {state.error && <span role="alert" className="text-rose-400">{state.error}</span>}
      <button type="submit" disabled={pending} className="px-2 py-1 rounded-lg bg-rose-600 text-white disabled:opacity-60">
        {pending ? "Excluindo..." : "Confirmar"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="px-2 py-1 text-slate-300">
        Cancelar
      </button>
    </form>
  );
}
