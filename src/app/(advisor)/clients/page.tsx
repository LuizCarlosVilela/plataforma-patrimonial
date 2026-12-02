import { ClientList, listClients } from "@/components/advisor/client-list";
import { requireUser } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function AdvisorClientsPage() {
  const user = await requireUser();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-100">Clientes</h1>
      <ClientList clients={await listClients(user.id)} />
    </div>
  );
}
