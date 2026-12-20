import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { AccountsManager } from "@/components/accounts/accounts-manager";
import { toAccountDTO } from "@/lib/account";
import { parseMonth } from "@/lib/finance";
import { getAccountBalances } from "@/server/queries/home";
import { applyDueRecurring } from "@/server/recurring";

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ edit?: string; new?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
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
      key={`${sp.edit ?? ""}-${sp.new ?? ""}`}
      initialEditId={sp.edit}
      initialNewCard={sp.new === "card"}
      initialAccounts={accounts}
      predicted={predicted}
      totals={{ current: balances.currentBalance, predicted: balances.predictedBalance }}
    />
  );
}
