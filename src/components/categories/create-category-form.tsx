"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import type { FormState } from "@/lib/form";
import { createCategory } from "@/server/actions/categories";

/** "Criar categoria" limpa tudo; "Salvar e criar outra" mantém tipo, cor, ícone e a principal. */
export function CreateCategoryForm({ children }: { children: React.ReactNode }) {
  const [state, action, pending] = useActionState(createCategory, {} as FormState);
  const form = useRef<HTMLFormElement>(null);
  const another = useRef(false);

  useEffect(() => {
    if (!state.message || !form.current) return;
    if (!another.current) return form.current.reset();
    const name = form.current.elements.namedItem("name") as HTMLInputElement;
    name.value = "";
    name.focus();
  }, [state]);

  return (
    <form
      ref={form}
      data-testid="category-form"
      className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3"
      // Envio pelo onSubmit para o React não limpar os campos quando há erro.
      onSubmit={(e) => {
        e.preventDefault();
        another.current = (e.nativeEvent as SubmitEvent).submitter?.dataset.another === "1";
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {children}
      {state.error && <p role="alert" className="text-sm text-rose-400">{state.error}</p>}
      {state.message && <p role="status" className="text-sm text-emerald-400">{state.message}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium">
          {pending && <Loader2 className="w-4 h-4 animate-spin" />}
          Criar categoria
        </button>
        <button type="submit" data-another="1" disabled={pending} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-200 text-sm font-medium disabled:opacity-60">
          Salvar e criar outra
        </button>
      </div>
    </form>
  );
}
