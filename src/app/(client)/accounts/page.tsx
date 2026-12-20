import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { AccountsManager } from "@/components/accounts/accounts-manager";
import { toAccountDTO } from "@/lib/account";
import { parseMonth } from "@/lib/finance";
import { getAccountBalances } from "@/server/queries/home";
import { applyDueRecurring } from "@/server/recurring";

export default async function AccountsPage() {
  const user = await requireUser();
  await applyDueRecurring(user.id);
  const balances = await getAccountBalances(user.id, parseMonth(undefined));
  const predicted = Object.fromEntries(balances.accounts.map((a) => [a.id, a.predictedBalance]));
  const rows = await getPrisma().account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const accounts = rows.map(toAccountDTO);

  return (
    <AccountsManager
      initialAccounts={accounts}
      predicted={predicted}
      totals={{ current: balances.currentBalance, predicted: balances.predictedBalance }}
    />
  );
}
