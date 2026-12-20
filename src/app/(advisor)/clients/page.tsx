import { ClientList, listClients } from "@/components/advisor/client-list";
import { requireAdvisor } from "@/server/auth/advisor";

export const dynamic = "force-dynamic";

export default async function AdvisorClientsPage() {
  const user = await requireAdvisor();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-100">Clientes</h1>
      <ClientList clients={await listClients(user.id)} />
    </div>
  );
}
