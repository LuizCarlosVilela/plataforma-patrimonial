import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { computeNetWorth } from "@/lib/net-worth";
import { formatBRL } from "@/lib/utils";
import { getPrisma } from "@/lib/prisma";
import { authorizedClients, logAdvisorAccess } from "@/server/auth/advisor";

/** Somente os clientes que autorizaram este consultor. */
export async function listClients(advisorId: string) {
  const clients = await getPrisma().user.findMany({
    where: authorizedClients(advisorId),
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      companyName: true,
      accounts: { select: { type: true, currentBalance: true } },
      patrimonyItems: { select: { kind: true, value: true } },
      goals: { select: { status: true } },
    },
  });
  await logAdvisorAccess(advisorId, clients.map((c) => c.id), "LIST_CLIENTS");
  return clients;
}

export function ClientList({ clients }: { clients: Awaited<ReturnType<typeof listClients>> }) {
  if (clients.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center">
        <Users className="w-12 h-12 mx-auto text-slate-600 mb-3" />
        <h2 className="text-lg font-medium text-slate-100">Nenhum cliente vinculado</h2>
        <p className="text-sm text-slate-400 mt-1">
          Peça ao cliente para informar o seu e-mail em Perfil → Meu consultor.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {clients.map((c) => (
        <li key={c.id}>
          <Link
            href={`/clients/${c.id}`}
            data-testid="client-item"
            className="flex items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-indigo-500"
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-100 truncate">{c.name}</p>
              <p className="text-xs text-slate-400 truncate">{c.companyName ?? c.email}</p>
              <p className="text-xs text-slate-400">
                {c.goals.filter((g) => g.status === "IN_PROGRESS").length} metas ativas
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-semibold text-slate-100">
                {formatBRL(computeNetWorth(c.accounts, c.patrimonyItems).netWorth)}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
