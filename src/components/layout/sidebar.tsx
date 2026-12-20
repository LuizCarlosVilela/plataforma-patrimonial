"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { logout } from "@/server/actions/auth";
import { NAV_ITEMS } from "./nav-items";
import { OriginLogo } from "./origin-logo";
import { NewEntryButton } from "@/components/entry/entry-provider";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex-col hidden md:flex">
      <div className="p-6">
        <OriginLogo />
      </div>
      <NewEntryButton variant="sidebar" />
      <nav className="flex-1 overflow-y-auto px-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const under = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
          // Em /reports/export vale só o item mais específico.
          const active = under(item.path) && !NAV_ITEMS.some((other) => other.path.length > item.path.length && under(other.path));
          return (
            <Link
              key={item.path}
              href={item.path}
              aria-current={active ? "page" : undefined}
              data-active={active ? "true" : "false"}
              className={cn(
                "flex items-center space-x-3 px-4 py-2.5 rounded-lg transition",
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
