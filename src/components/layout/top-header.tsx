import Link from "next/link";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { AccountMenu } from "./account-menu";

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
        <AccountMenu userName={userName} userRole={userRole} />

        {userRole === "CLIENT" && (
          <Link href="/more" aria-label="Menu" className="md:hidden p-2 text-slate-400 rounded-lg hover:bg-slate-900">
            <Menu className="w-5 h-5" />
          </Link>
        )}
      </div>
    </header>
  );
}
