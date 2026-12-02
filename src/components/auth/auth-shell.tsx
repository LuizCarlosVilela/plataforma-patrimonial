import { Building2 } from "lucide-react";
import { OriginLogo } from "@/components/layout/origin-logo";

/** Layout de duas colunas das telas de acesso: marca à esquerda, formulário à direita. */
export function AuthShell({ brand, children }: { brand: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex bg-slate-950">
      <aside className="hidden lg:flex lg:w-[45%] relative flex-col justify-between gap-10 p-16">
        <div className="brand-grid absolute inset-0" aria-hidden="true" />
        {brand}
        <div className="relative flex items-center gap-3 text-slate-400 text-xs">
          <Building2 size={14} />
          <span>Carvalho Group · Diagnóstico Patrimonial</span>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <div className="lg:hidden px-8 py-5 border-b border-slate-800">
          <OriginLogo />
        </div>
        <main className="flex-1 flex items-center justify-center px-6 py-10">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </div>
  );
}

export const authInputClass =
  "w-full pl-9 pr-4 py-2.5 bg-slate-950 border border-slate-700 rounded-lg text-base md:text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";
export const authLabelClass = "block text-xs font-medium text-slate-300 mb-1.5";
export const authSubmitClass =
  "w-full py-2.5 rounded-lg font-medium text-sm bg-indigo-600 shadow-gold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed";
