"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { findBank, searchBanks } from "@/lib/banks";
import { BankBadge } from "./bank-badge";

/** Busca de banco com ícone; também aceita um nome que não está na lista. */
export function BankSelect({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = findBank(value);
  const options = searchBanks(value);

  return (
    <div
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="relative">
        {selected && (
          <span className="absolute left-2 top-1/2 -translate-y-1/2">
            <BankBadge bank={selected} className="w-6 h-6 text-[9px]" />
          </span>
        )}
        <input
          id="account-bank"
          data-testid="account-bank"
          className={`${className} pr-9 ${selected ? "pl-10" : ""}`}
          maxLength={60}
          autoComplete="off"
          placeholder="Pesquisar banco..."
          value={value}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
        />
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
      </div>
      {/* No fluxo da página (não flutuante) para não ser cortado no celular. */}
      {open && options.length > 0 && (
        <ul className="mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900">
          {options.map((b) => (
            <li key={b.name}>
              <button
                type="button"
                data-testid="bank-option"
                // mantém o foco no campo até o clique ser registrado (Safari não foca botões)
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(b.name);
                  setOpen(false);
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-left text-sm text-slate-100 hover:bg-slate-800 focus:bg-slate-800"
              >
                <BankBadge bank={b} />
                {b.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
