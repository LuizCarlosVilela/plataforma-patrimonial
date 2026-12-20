"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GROUP_COOKIE } from "@/lib/invoice-lines";

/** Preferência do aparelho: uma linha por fatura em vez de cada compra no cartão. */
export function GroupToggle({ grouped }: { grouped: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // a caixa muda na hora; a lista acompanha quando o servidor responde
  const [checked, setChecked] = useState(grouped);
  return (
    <label className="flex items-center gap-2 text-sm text-slate-300 mb-3">
      <input
        type="checkbox"
        data-testid="tx-group-card"
        checked={checked}
        disabled={pending}
        onChange={(e) => {
          setChecked(e.target.checked);
          document.cookie = `${GROUP_COOKIE}=${e.target.checked ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
          startTransition(() => router.refresh());
        }}
        className="w-4 h-4 accent-[#b08a3e]"
      />
      Agrupar compras no cartão por fatura
    </label>
  );
}
