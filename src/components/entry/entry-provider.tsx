"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, CreditCard, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TransactionItem } from "@/server/queries/transactions";
import { EntryModal } from "./entry-modal";
import { ModalShell } from "./modal-shell";
import type { EntryData, EntryKind, EntryPreset } from "./types";

interface EntryApi {
  data: EntryData;
  openMenu: () => void;
  openNew: (kind: EntryKind, preset?: EntryPreset) => void;
  openEdit: (tx: TransactionItem) => void;
}

const Context = createContext<EntryApi | null>(null);

export function useEntry(): EntryApi {
  const api = useContext(Context);
  if (!api) throw new Error("EntryProvider ausente");
  return api;
}

const OPTIONS = [
  { kind: "EXPENSE", label: "Despesa", icon: ArrowUpRight, color: "text-rose-400" },
  { kind: "INCOME", label: "Receita", icon: ArrowDownRight, color: "text-emerald-400" },
  { kind: "CARD", label: "Despesa no cartão", icon: CreditCard, color: "text-indigo-400" },
  { kind: "TRANSFER", label: "Transferência", icon: ArrowLeftRight, color: "text-slate-300" },
] as const;

type State =
  | { view: "closed" }
  | { view: "menu" }
  | { view: "new"; kind: EntryKind; preset?: EntryPreset }
  | { view: "edit"; tx: TransactionItem };

export function EntryProvider({ data, children }: { data: EntryData; children: React.ReactNode }) {
  const [state, setState] = useState<State>({ view: "closed" });
  const close = useCallback(() => setState({ view: "closed" }), []);
  const api = useMemo<EntryApi>(
    () => ({
      data,
      openMenu: () => setState({ view: "menu" }),
      openNew: (kind, preset) => setState({ view: "new", kind, preset }),
      openEdit: (tx) => setState({ view: "edit", tx }),
    }),
    [data],
  );

  return (
    <Context.Provider value={api}>
      {children}
      {state.view === "menu" && (
        <ModalShell title="O que você quer lançar?" onClose={close}>
          <div className="grid grid-cols-2 gap-3 p-4">
            {OPTIONS.map(({ kind, label, icon: Icon, color }) => (
              <button
                key={kind}
                type="button"
                data-testid={`new-${kind}`}
                onClick={() => setState({ view: "new", kind })}
                className="flex flex-col items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-4 text-sm text-slate-100"
              >
                <Icon className={cn("w-5 h-5", color)} />
                {label}
              </button>
            ))}
          </div>
        </ModalShell>
      )}
      {state.view === "new" && <EntryModal data={data} initialKind={state.kind} preset={state.preset} onClose={close} />}
      {state.view === "edit" && <EntryModal key={state.tx.id} data={data} initialKind="EXPENSE" editing={state.tx} onClose={close} />}
    </Context.Provider>
  );
}

/** Botão "+" do menu lateral e da barra inferior. */
export function NewEntryButton({ variant }: { variant: "sidebar" | "bottom" }) {
  const { openMenu } = useEntry();
  return (
    <button
      type="button"
      data-testid="global-new"
      aria-label="Novo lançamento"
      onClick={openMenu}
      className={cn(
        "bg-indigo-600 hover:bg-indigo-500 flex items-center justify-center font-medium",
        variant === "sidebar" ? "mx-4 mb-3 gap-2 rounded-xl py-2.5 text-sm" : "w-11 h-11 -my-2 rounded-full shadow-gold shrink-0",
      )}
    >
      <Plus className="w-5 h-5" />
      {variant === "sidebar" && <span>Novo</span>}
    </button>
  );
}

/** Atalho que abre o formulário já no tipo escolhido. */
export function NewEntryLink({
  kind,
  preset,
  className,
  children,
  testId,
}: {
  kind: EntryKind;
  preset?: EntryPreset;
  className?: string;
  children: React.ReactNode;
  testId?: string;
}) {
  const { openNew } = useEntry();
  return (
    <button type="button" data-testid={testId} onClick={() => openNew(kind, preset)} className={className}>
      {children}
    </button>
  );
}
