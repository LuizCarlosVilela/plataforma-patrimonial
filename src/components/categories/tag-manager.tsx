"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { fieldClass } from "@/lib/form";
import { formatBRL } from "@/lib/utils";
import { createTag, deleteTag, updateTag } from "@/server/actions/tags";

interface Tag {
  id: string;
  name: string;
  color: string | null;
  count: number;
  income: number;
  expense: number;
}

function TagForm({ tag, onDone }: { tag?: Tag; onDone?: () => void }) {
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState(tag?.color ?? "#b08a3e");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <form
      noValidate
      data-testid={tag ? "tag-edit" : "tag-form"}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        startTransition(async () => {
          const result = tag ? await updateTag(tag.id, { name, color }) : await createTag({ name, color });
          if (!result.ok) return setError(result.error);
          if (!tag) setName("");
          onDone?.();
        });
      }}
    >
      <input aria-label="Nome da tag" placeholder="Nome da tag" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} className={`${fieldClass} flex-1 w-auto min-w-0`} />
      <input type="color" aria-label="Cor da tag" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 bg-slate-800 border border-slate-700 rounded-lg" />
      <button type="submit" disabled={pending} className="px-4 py-2 rounded-xl bg-indigo-600 text-sm font-medium disabled:opacity-60">
        {tag ? "Salvar tag" : "Criar tag"}
      </button>
      {error && <p role="alert" className="basis-full text-sm text-rose-400">{error}</p>}
    </form>
  );
}

function TagItem({ tag, max, month }: { tag: Tag; max: number; month: string }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div data-testid="tag-item" className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 space-y-2">
      <div className="flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: tag.color ?? "#b08a3e" }} />
        <Link href={`/transactions?tagId=${tag.id}&month=${month}`} className="text-sm text-white truncate">{tag.name}</Link>
        <span className="ml-auto text-xs text-slate-400 shrink-0">{tag.count} lançamento(s)</span>
        <button type="button" aria-label={`Editar ${tag.name}`} onClick={() => setMode(mode === "edit" ? "view" : "edit")} className="p-2 text-slate-400">
          <Pencil className="w-4 h-4" />
        </button>
        {mode === "delete" ? (
          <button
            type="button"
            disabled={pending}
            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-sm"
            onClick={() =>
              startTransition(async () => {
                const result = await deleteTag(tag.id);
                if (!result.ok) setError(result.error);
              })
            }
          >
            Confirmar
          </button>
        ) : (
          <button type="button" aria-label={`Excluir ${tag.name}`} onClick={() => setMode("delete")} className="p-2 text-slate-400 hover:text-rose-400">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden" aria-hidden="true">
        <div className="h-full" style={{ width: `${(tag.expense / max) * 100}%`, backgroundColor: tag.color ?? "#b08a3e" }} />
      </div>
      <p className="text-xs text-slate-400">Despesas {formatBRL(tag.expense)} · Receitas {formatBRL(tag.income)}</p>
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      {mode === "edit" && <TagForm tag={tag} onDone={() => setMode("view")} />}
    </div>
  );
}

export function TagManager({ tags, month }: { tags: Tag[]; month: string }) {
  const max = Math.max(1, ...tags.map((t) => t.expense));
  return (
    <div className="space-y-3">
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
        <TagForm />
      </div>
      {tags.length === 0 && <p className="text-sm text-slate-400">Nenhuma tag criada.</p>}
      {tags.map((tag) => (
        <TagItem key={tag.id} tag={tag} max={max} month={month} />
      ))}
    </div>
  );
}
