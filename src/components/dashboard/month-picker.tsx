import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthLabel, shiftMonth } from "@/lib/finance";

export function MonthPicker({
  basePath,
  month,
  params,
}: {
  basePath: string;
  month: string;
  /** Outros filtros que devem sobreviver à troca de mês. */
  params?: Record<string, string>;
}) {
  const href = (target: string) => {
    const query = new URLSearchParams(Object.entries(params ?? {}).filter(([, v]) => v));
    query.set("month", target);
    return `${basePath}?${query}`;
  };
  const arrow = "p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800";
  return (
    <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-1 mb-4">
      <Link href={href(shiftMonth(month, -1))} aria-label="Mês anterior" className={arrow}>
        <ChevronLeft className="w-4 h-4" />
      </Link>
      <span data-testid="month-label" className="inline-block text-sm font-medium text-slate-200 first-letter:uppercase">
        {monthLabel(month)}
      </span>
      <Link href={href(shiftMonth(month, 1))} aria-label="Próximo mês" className={arrow}>
        <ChevronRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
