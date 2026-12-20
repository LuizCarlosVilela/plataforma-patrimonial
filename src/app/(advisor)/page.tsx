import { ClientList, listClients } from "@/components/advisor/client-list";
import { computeNetWorth } from "@/lib/net-worth";
import { formatBRL } from "@/lib/utils";
import { requireAdvisor } from "@/server/auth/advisor";

export const dynamic = "force-dynamic";

export default async function AdvisorDashboardPage() {
  const user = await requireAdvisor();
  const clients = await listClients(user.id);
  const total = clients.reduce((sum, c) => sum + computeNetWorth(c.accounts, c.patrimonyItems).netWorth, 0);
  const activeGoals = clients.reduce((sum, c) => sum + c.goals.filter((g) => g.status === "IN_PROGRESS").length, 0);
  const cards = [
    { label: "Clientes", value: String(clients.length) },
    { label: "Patrimônio acompanhado", value: formatBRL(total) },
    { label: "Metas ativas", value: String(activeGoals) },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-100">Painel do Consultor</h1>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">{c.label}</p>
            <p className="text-xl font-bold text-slate-100">{c.value}</p>
          </div>
        ))}
      </div>
      <ClientList clients={clients} />
    </div>
  );
}
