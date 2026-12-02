import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { AccountsManager } from "@/components/accounts/accounts-manager";
import { toAccountDTO } from "@/lib/account";

export default async function AccountsPage() {
  const user = await requireUser();
  const rows = await getPrisma().account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const accounts = rows.map(toAccountDTO);

  return <AccountsManager initialAccounts={accounts} />;
}
