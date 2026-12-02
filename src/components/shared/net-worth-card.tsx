"use client";

import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { cn, formatBRL } from "@/lib/utils";

interface NetWorthCardProps {
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  monthChange?: number | null;
  className?: string;
}

export function NetWorthCard({ netWorth, totalAssets, totalLiabilities, monthChange, className }: NetWorthCardProps) {
  const up = (monthChange ?? 0) >= 0;
  const ChangeIcon = up ? ArrowUpRight : ArrowDownRight;

  return (
    <section className={cn("bg-slate-900 border border-slate-800 rounded-xl p-6", className)}>
      <div className="flex items-start justify-between">
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-[0.15em]">Patrimônio Líquido</span>
          <h2 data-testid="net-worth" className={cn("text-3xl font-bold mt-2", netWorth >= 0 ? "text-slate-100" : "text-rose-400")}>
            {formatBRL(netWorth)}
          </h2>
          {monthChange != null && (
            <p className={cn("text-xs font-medium mt-1 flex items-center gap-1", up ? "text-emerald-400" : "text-rose-400")}>
              <ChangeIcon className="w-3 h-3" />
              {up ? "+" : ""}
              {monthChange.toFixed(1)}% este mês
            </p>
          )}
        </div>
        <span className="w-12 h-12 rounded-xl flex items-center justify-center bg-indigo-600/10 text-xl font-bold text-indigo-400" aria-hidden="true">
          O
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 pt-5 mt-5 border-t border-slate-800">
        <div>
          <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1 uppercase tracking-wider">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
            <span>Ativos</span>
          </div>
          <p className="text-base font-semibold text-slate-100">{formatBRL(totalAssets)}</p>
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-slate-400 text-xs mb-1 uppercase tracking-wider">
            <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
            <span>Passivos</span>
          </div>
          <p className="text-base font-semibold text-slate-100">{formatBRL(totalLiabilities)}</p>
        </div>
      </div>
    </section>
  );
}
