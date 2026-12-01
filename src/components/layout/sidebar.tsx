"use client";

import { Home, Wallet, Target, ArrowRightLeft, Sparkles, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { logout } from "@/server/actions/auth";

const menuItems = [
  { name: "Dashboard", path: "/dashboard", icon: Home },
  { name: "Contas", path: "/accounts", icon: Wallet },
  { name: "Metas", path: "/goals", icon: Target },
  { name: "Transações", path: "/transactions", icon: ArrowRightLeft },
  { name: "Concierge", path: "/concierge", icon: Sparkles },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex-col hidden md:flex">
      <div className="p-6">
        <h1 className="text-xl font-bold text-white">S1NC</h1>
      </div>
      <nav className="flex-1 px-4 space-y-2">
        {menuItems.map((item) => {
          const active = pathname === item.path || pathname.startsWith(`${item.path}/`);
          return (
            <Link
              key={item.path}
              href={item.path}
              aria-current={active ? "page" : undefined}
              data-active={active ? "true" : "false"}
              className={cn(
                "flex items-center space-x-3 px-4 py-3 rounded-lg transition",
                active
                  ? "bg-indigo-600/20 text-indigo-300 font-semibold"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              )}
            >
              <item.icon size={20} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-800">
        <form action={logout}>
          <button
            type="submit"
            data-testid="logout-button"
            className="flex items-center space-x-3 px-4 py-3 text-slate-400 hover:text-red-400 w-full transition"
          >
            <LogOut size={20} />
            <span>Sair</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
