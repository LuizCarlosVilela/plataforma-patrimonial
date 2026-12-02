"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { logout } from "@/server/actions/auth";

interface AccountMenuProps {
  userName: string;
  userRole: "CLIENT" | "ADVISOR" | "ADMIN";
}

/** Menu da conta: fecha ao navegar e ao tocar fora. */
export function AccountMenu({ userName, userRole }: AccountMenuProps) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false;
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <details ref={ref} className="relative group">
      <summary
        data-testid="header-menu"
        aria-label="Menu da conta"
        className="flex items-center gap-2 p-1.5 cursor-pointer list-none rounded-lg text-slate-400 hover:bg-slate-900"
      >
        <span className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-slate-100">
          {userName.charAt(0).toUpperCase()}
        </span>
        <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute right-0 mt-2 w-52 bg-slate-900 border border-slate-800 rounded-xl shadow-lg overflow-hidden z-50">
        <div className="px-4 py-3 border-b border-slate-800">
          <p className="text-sm font-medium text-slate-100">{userName}</p>
          <p className="text-xs text-slate-400 capitalize">{userRole.toLowerCase()}</p>
        </div>
        {userRole === "CLIENT" && (
          <Link href="/profile" className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-400 hover:bg-slate-950">
            <UserRound className="w-4 h-4" />
            Perfil
          </Link>
        )}
        <form action={logout}>
          <button
            type="submit"
            data-testid="header-logout-button"
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </form>
      </div>
    </details>
  );
}
