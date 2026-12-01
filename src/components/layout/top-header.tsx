"use client";

import { cn } from "@/lib/utils";
import { ShieldCheck, Menu, LogOut } from "lucide-react";
import { logout } from "@/server/actions/auth";

interface TopHeaderProps {
  userName: string;
  userRole: "CLIENT" | "ADVISOR" | "ADMIN";
  showMobileMenu?: boolean;
  onMenuClick?: () => void;
  className?: string;
}

export function TopHeader({ userName, userRole, showMobileMenu = true, onMenuClick, className }: TopHeaderProps) {
  const firstName = userName.split(" ")[0] ?? userName;

  return (
    <header className={cn("flex items-center justify-between mb-6", className)}>
      <div>
        <span className="text-xs font-medium text-slate-400">Olá,</span>
        <h1 className="text-lg font-bold text-white" data-testid="header-user-name">
          {firstName}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2.5 py-1 rounded-full text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>W1 Sync</span>
        </div>

        <div className="hidden sm:block text-right">
          <p className="text-xs font-medium text-white leading-tight">{userName}</p>
          <p className="text-[10px] text-slate-400 capitalize leading-tight">{userRole.toLowerCase()}</p>
        </div>

        <form action={logout}>
          <button
            type="submit"
            data-testid="header-logout-button"
            className="flex items-center gap-2 p-2 text-slate-400 hover:text-rose-400 transition-colors rounded-lg hover:bg-slate-800"
            aria-label="Sair"
          >
            <LogOut className="w-5 h-5" />
            <span className="hidden sm:inline text-sm">Sair</span>
          </button>
        </form>

        {showMobileMenu && onMenuClick && (
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 text-slate-400 hover:text-white transition-colors rounded-lg hover:bg-slate-800"
            aria-label="Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
      </div>
    </header>
  );
}
