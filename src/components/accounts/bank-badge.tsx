import type { Bank } from "@/lib/banks";

const LIGHT = new Set(["#ffeb00", "#00ffcc", "#90e8e0"]);

export function BankBadge({ bank, className = "w-7 h-7 text-[10px]" }: { bank: Bank; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid="bank-badge"
      className={`shrink-0 rounded-full flex items-center justify-center font-bold ring-1 ring-slate-100/20 ${className}`}
      style={{ background: bank.color, color: LIGHT.has(bank.color) ? "#16171b" : "#ffffff" }}
    >
      {bank.initials}
    </span>
  );
}
