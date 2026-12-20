import { redirect } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";

/** O papel vem do banco: layouts e o token da sessão não bastam como autorização. */
export async function requireAdvisor() {
  const user = await requireUser();
  if (user.role === "CLIENT") redirect("/dashboard");
  return user;
}

/** Só vale o vínculo que o cliente autorizou. */
export const authorizedClients = (advisorId: string) => ({ advisorId, advisorConsentAt: { not: null } });

export async function logAdvisorAccess(advisorId: string, clientIds: string[], action: string) {
  if (clientIds.length === 0) return;
  await getPrisma().advisorAuditLog.createMany({
    data: clientIds.map((clientId) => ({ advisorId, clientId, action })),
  });
}
