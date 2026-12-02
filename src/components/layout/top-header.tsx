import Link from "next/link";
import { ChevronDown, LogOut, Menu, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/server/actions/auth";

interface TopHeaderProps {
  userName: string;
  userRole: "CLIENT" | "ADVISOR" | "ADMIN";
  className?: string;
}

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" })
      .formatToParts(new Date())
      .find((p) => p.type === "hour")?.value ?? 0
  );
  return hour < 12 ? "Bom dia," : hour < 18 ? "Boa tarde," : "Boa noite,";
}

export function TopHeader({ userName, userRole, className }: TopHeaderProps) {
  const firstName = userName.split(" ")[0] ?? userName;

  return (
    <header className={cn("flex items-center justify-between mb-6", className)}>
      <div>
        <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{greeting()}</span>
        <h1 className="text-xl font-semibold text-slate-100 mt-0.5" data-testid="header-user-name">
          {firstName}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <details className="relative group">
          <summary
            data-testid="header-menu"
            aria-label="Menu da conta"
            className="flex items-center gap-2 p-1.5 cursor-pointer list-none rounded-lg text-slate-400 hover:bg-slate-900"
          >
            <span className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-slate-100">
              {firstName.charAt(0).toUpperCase()}
            </span>
            <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="absolute right-0 mt-2 w-52 bg-slate-900 border border-slate-800 rounded-xl shadow-lg overflow-hidden z-50">
            <div className="px-4 py-3 border-b border-slate-800">
              <p className="text-sm font-medium text-slate-100">{userName}</p>
              <p className="text-xs text-slate-400 capitalize">{userRole.toLowerCase()}</p>
            </div>
            <Link href="/profile" className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-400 hover:bg-slate-950">
              <UserRound className="w-4 h-4" />
              Perfil
            </Link>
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

        {userRole === "CLIENT" && (
          <Link href="/more" aria-label="Menu" className="md:hidden p-2 text-slate-400 rounded-lg hover:bg-slate-900">
            <Menu className="w-5 h-5" />
          </Link>
        )}
      </div>
    </header>
  );
}
