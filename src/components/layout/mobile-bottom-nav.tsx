"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { TrendingUp, ArrowUpRight, ShieldCheck, CreditCard, Target, Sparkles } from "lucide-react";

interface MobileBottomNavProps {
  role?: "CLIENT" | "ADVISOR" | "ADMIN";
}

export function MobileBottomNav({ role = "CLIENT" }: MobileBottomNavProps) {
  const pathname = usePathname();

  const tabs = [
    { id: "dashboard", label: "Início", icon: TrendingUp, href: "/dashboard" },
    { id: "transactions", label: "Extrato", icon: ArrowUpRight, href: "/transactions" },
    { id: "accounts", label: "Contas", icon: CreditCard, href: "/accounts" },
    { id: "goals", label: "Metas", icon: Target, href: "/goals" },
    { id: "concierge", label: "Concierge", icon: Sparkles, href: "/concierge" },
    ...(role === "ADVISOR"
      ? [{ id: "advisor", label: "Assessor", icon: ShieldCheck, href: "/" }]
      : []),
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-950/90 backdrop-blur-md border-t border-slate-800 px-4 py-3 flex justify-around items-center text-xs text-slate-400 z-40">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-1 transition-all",
              isActive ? "text-indigo-400 font-semibold" : "hover:text-slate-200"
            )}
          >
            <Icon className={cn("w-5 h-5", isActive && "text-indigo-400")} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
