"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { NewEntryButton } from "@/components/entry/entry-provider";
import { cn } from "@/lib/utils";
import { TrendingUp, ArrowUpRight, ShieldCheck, CreditCard, Target } from "lucide-react";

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
    { id: "advisor", label: "Assessor", icon: ShieldCheck, href: role === "ADVISOR" ? "/" : "/concierge" },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-950/90 backdrop-blur-md border-t border-slate-800 px-2 py-3 flex justify-around items-center text-xs text-slate-400 z-40">
      {tabs.map((tab, index) => {
        const Icon = tab.icon;
        const isActive = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        return (
          <Fragment key={tab.id}>
          {index === 2 && role === "CLIENT" && <NewEntryButton variant="bottom" />}
          <Link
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
          </Fragment>
        );
      })}
    </nav>
  );
}
