import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { AccountsManager } from "@/components/accounts/accounts-manager";
import type { AccountDTO } from "@/server/actions/accounts";

export default async function AccountsPage() {
  const user = await requireUser();
  const rows = await getPrisma().account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const accounts: AccountDTO[] = rows.map((a) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    currentBalance: Number(a.currentBalance.toString()),
    currency: a.currency,
  }));

  return <AccountsManager initialAccounts={accounts} />;
}
