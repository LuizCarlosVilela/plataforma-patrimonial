"use client";

import { Pencil } from "lucide-react";
import type { TransactionItem } from "@/server/queries/transactions";
import { useEntry } from "./entry-provider";

/** Abre o formulário de edição a partir de telas renderizadas no servidor. */
export function EditEntryButton({ tx }: { tx: TransactionItem }) {
  const { openEdit } = useEntry();
  return (
    <button type="button" aria-label={`Editar ${tx.description}`} onClick={() => openEdit(tx)} className="p-2 shrink-0 text-slate-400 hover:text-white">
      <Pencil className="w-4 h-4" />
    </button>
  );
}
