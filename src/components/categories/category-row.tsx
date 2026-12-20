"use client";

import { useActionState, useState } from "react";
import { Pencil } from "lucide-react";
import { ActionForm, DeleteButton } from "@/components/forms/action-form";
import { fieldClass, type FormState } from "@/lib/form";
import { archiveCategory, deleteCategory, updateCategory } from "@/server/actions/categories";
import { CATEGORY_ICONS, CategoryIcon } from "./icons";

export interface CategoryItem {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  kind: "INCOME" | "EXPENSE" | null;
  parentId: string | null;
  own: boolean;
  archived: boolean;
}

export function CategoryFields({ category, kind }: { category?: CategoryItem; kind?: string }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      <select name="kind" aria-label="Tipo da categoria" defaultValue={category ? (category.kind ?? "") : kind} className={fieldClass}>
        <option value="EXPENSE">Despesa</option>
        <option value="INCOME">Receita</option>
        <option value="">Receita e despesa</option>
      </select>
      <select name="icon" aria-label="Ícone" defaultValue={category?.icon ?? "Tag"} className={fieldClass}>
        {Object.entries(CATEGORY_ICONS).map(([value, { label }]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-sm text-slate-400">
        Cor
        <input type="color" name="color" defaultValue={category?.color ?? "#b08a3e"} className="h-9 w-16 bg-slate-800 border border-slate-700 rounded-lg" />
      </label>
    </div>
  );
}

function Archive({ category }: { category: CategoryItem }) {
  const [state, action, pending] = useActionState(archiveCategory, {} as FormState);
  return (
    <form action={action} className="flex items-center gap-1">
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="archived" value={String(!category.archived)} />
      {state.error && <span role="alert" className="text-xs text-rose-400">{state.error}</span>}
      <button type="submit" disabled={pending} aria-label={`${category.archived ? "Reativar" : "Arquivar"} ${category.name}`} className="px-2 py-1 text-xs text-slate-400 hover:text-white">
        {category.archived ? "Reativar" : "Arquivar"}
      </button>
    </form>
  );
}

export function CategoryRow({ category }: { category: CategoryItem }) {
  const [editing, setEditing] = useState(false);
  return (
    <div data-testid="category-item" className={category.parentId ? "pl-6 text-slate-400 text-sm" : "text-white font-medium text-sm"}>
      <div className="flex items-center justify-between gap-2 min-h-10">
        <span className="flex items-center gap-2 min-w-0">
          <CategoryIcon name={category.icon} color={category.color} />
          <span className="truncate">{category.name}</span>
        </span>
        {category.own && (
          <span className="flex items-center gap-1 font-normal">
            <button type="button" aria-label={`Editar ${category.name}`} onClick={() => setEditing(!editing)} className="p-2 text-slate-400 hover:text-white">
              <Pencil className="w-4 h-4" />
            </button>
            <Archive category={category} />
            <DeleteButton action={deleteCategory} id={category.id} label={category.name} />
          </span>
        )}
      </div>
      {editing && (
        <ActionForm action={updateCategory} submitLabel="Salvar alterações" testId="category-edit" className="my-2 font-normal">
          <input type="hidden" name="id" value={category.id} />
          <input name="name" aria-label="Novo nome" defaultValue={category.name} required maxLength={50} className={fieldClass} />
          <CategoryFields category={category} />
        </ActionForm>
      )}
    </div>
  );
}
