"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { fieldClass } from "@/lib/form";
import { moveCategory } from "@/server/actions/categories";
import { CategoryRow, type CategoryItem } from "./category-row";

const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
const arrow = "p-1 text-slate-500 hover:text-white disabled:opacity-20";

/** Lista com busca e reordenação. `items` já vem na ordem do usuário. */
export function CategoryList({ items }: { items: CategoryItem[] }) {
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();
  const term = normalize(query.trim());
  const matches = (c: CategoryItem) => normalize(c.name).includes(term);
  // Subcategoria cuja principal não aparece na aba vira linha própria.
  const roots = items.filter((c) => !c.parentId || !items.some((p) => p.id === c.parentId));
  const childrenOf = (id: string) => items.filter((c) => c.parentId === id);
  const shown = roots.filter((root) => !term || matches(root) || childrenOf(root.id).some(matches));

  function row(category: CategoryItem, siblings: CategoryItem[]) {
    const ids = siblings.map((s) => s.id);
    const index = ids.indexOf(category.id);
    return (
      <div key={category.id} className="flex items-start gap-1">
        {!term && (
          <span className="flex shrink-0 pt-1.5">
            <button type="button" aria-label={`Subir ${category.name}`} disabled={pending || index === 0} onClick={() => startTransition(() => moveCategory(category.id, ids, "up"))} className={arrow}>
              <ChevronUp className="w-4 h-4" />
            </button>
            <button type="button" aria-label={`Descer ${category.name}`} disabled={pending || index === ids.length - 1} onClick={() => startTransition(() => moveCategory(category.id, ids, "down"))} className={arrow}>
              <ChevronDown className="w-4 h-4" />
            </button>
          </span>
        )}
        <div className="min-w-0 flex-1">
          <CategoryRow category={category} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input type="search" aria-label="Buscar categoria" placeholder="Buscar categoria" value={query} onChange={(e) => setQuery(e.target.value)} className={`${fieldClass} pl-9`} />
      </div>
      {shown.length === 0 && <p className="text-sm text-slate-400">{term ? "Nenhuma categoria encontrada." : "Nenhuma categoria aqui."}</p>}
      {shown.map((root) => {
        const children = childrenOf(root.id);
        return (
          <div key={root.id} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
            {row(root, roots)}
            {children.filter((c) => !term || matches(root) || matches(c)).map((c) => row(c, children))}
          </div>
        );
      })}
    </div>
  );
}
