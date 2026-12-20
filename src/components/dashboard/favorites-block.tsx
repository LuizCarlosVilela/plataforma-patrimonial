"use client";

import { useTransition } from "react";
import { X } from "lucide-react";
import { useEntry } from "@/components/entry/entry-provider";
import { formatBRL } from "@/lib/utils";
import { setFavorite } from "@/server/actions/favorites";

/** Um toque abre o formulário preenchido; o X tira dos favoritos. */
export function FavoritesBlock() {
  const { data, openNew } = useEntry();
  const [pending, startTransition] = useTransition();
  return (
    <section className="mb-6" data-testid="home-favorites">
      <h3 className="font-semibold text-xs text-slate-400 uppercase tracking-wider mb-3">Favoritos</h3>
      {data.favorites.length === 0 ? (
        <p className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 text-sm text-slate-400">
          Nenhum favorito. Marque &quot;Salvar como favorito&quot; ao fazer um lançamento.
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {data.favorites.map((f) => (
            <div key={f.id} data-testid="home-favorite" className="flex items-center gap-1 bg-slate-900/70 border border-slate-800 rounded-xl p-1">
              <button type="button" onClick={() => openNew(f.kind, { favorite: f })} className="flex flex-1 min-w-0 items-center justify-between gap-2 p-2 text-left">
                <span className="min-w-0">
                  <span className="block text-sm text-white truncate">{f.description}</span>
                  <span className="block text-xs text-slate-400 truncate">{f.accountName}</span>
                </span>
                <span className="text-sm font-semibold shrink-0 text-slate-200">{formatBRL(f.amount)}</span>
              </button>
              <button
                type="button"
                aria-label={`Remover ${f.description} dos favoritos`}
                disabled={pending}
                onClick={() => startTransition(async () => void (await setFavorite(f.id, false)))}
                className="p-2 text-slate-400 hover:text-rose-400 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
