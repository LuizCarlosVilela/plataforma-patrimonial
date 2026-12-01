"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  page: number;
  totalPages: number;
  total: number;
}

const btn =
  "flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-800 bg-slate-900 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed";

export function TransactionsPagination({ page, totalPages, total }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function go(target: number) {
    const sp = new URLSearchParams(searchParams.toString());
    if (target <= 1) sp.delete("page");
    else sp.set("page", String(target));
    const qs = sp.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }

  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-2 mt-6">
      <button type="button" data-testid="tx-prev" className={btn} disabled={page <= 1} onClick={() => go(page - 1)}>
        <ChevronLeft className="w-4 h-4" />
        Anterior
      </button>
      <span className="text-xs text-slate-400 text-center" data-testid="tx-page-info">
        Página {page} de {totalPages} ({total})
      </span>
      <button
        type="button"
        data-testid="tx-next"
        className={btn}
        disabled={page >= totalPages}
        onClick={() => go(page + 1)}
      >
        Próxima
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}
