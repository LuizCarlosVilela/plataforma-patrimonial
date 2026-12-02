"use client";

import { cn } from "@/lib/utils";

interface GoalProgressCardProps {
  id: string;
  title: string;
  currentAmount: number;
  targetAmount: number;
  targetDate?: Date | string | null;
  status: "IN_PROGRESS" | "COMPLETED" | "PAUSED";
  categoryTag?: string | null;
  className?: string;
}

export function GoalProgressCard({
  id,
  title,
  currentAmount,
  targetAmount,
  targetDate,
  status,
  categoryTag,
  className,
}: GoalProgressCardProps) {
  const formatBRL = (val: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val);

  const progress = Math.min(Math.round((currentAmount / (targetAmount || 1)) * 100), 100);
  const isCompleted = status === "COMPLETED";

  const statusLabel = { IN_PROGRESS: "Em Progresso", COMPLETED: "Concluída", PAUSED: "Pausada" };

  return (
    <div
      data-testid="dashboard-goal"
      data-goal-id={id}
      className={cn("bg-slate-900 border border-slate-800 rounded-xl p-5", className)}
    >
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-medium text-slate-100 truncate">{title}</span>
          <span className="shrink-0 px-2 py-0.5 rounded-full border border-slate-700 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {statusLabel[status]}
          </span>
        </div>
        <span className="text-lg font-bold text-slate-100 shrink-0">{progress}%</span>
      </div>
      <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            isCompleted ? "bg-indigo-600" : "bg-gradient-to-r from-indigo-600 to-slate-300"
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex justify-between items-center mt-3 text-xs text-slate-400">
        <span className="font-medium text-slate-100">{formatBRL(currentAmount)}</span>
        <span>de {formatBRL(targetAmount)}</span>
      </div>
      {categoryTag && (
        <span className="inline-block mt-2 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider border border-slate-700 rounded text-slate-400">
          {categoryTag}
        </span>
      )}
      {targetDate && (
        <div className="mt-2 text-xs text-slate-400">
          Prazo: {new Date(targetDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })}
        </div>
      )}
    </div>
  );
}
