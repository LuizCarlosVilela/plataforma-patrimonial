import { cn } from "@/lib/utils";

export function Bar({ percent, over, label }: { percent: number; over?: boolean; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 bg-slate-800 rounded-full overflow-hidden">
      <div className={cn("h-full", over || percent > 100 ? "bg-rose-500" : "bg-indigo-500")} style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }} />
    </div>
  );
}

export const INVOICE_STATUS = {
  OPEN: { label: "Aberta", color: "text-indigo-300" },
  CLOSED: { label: "Fechada", color: "text-slate-300" },
  OVERDUE: { label: "Vencida", color: "text-rose-400" },
  PAID: { label: "Paga", color: "text-emerald-400" },
} as const;

export const shortDate = (date: Date) => date.toLocaleDateString("pt-BR", { timeZone: "UTC" });
