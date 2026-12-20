import { MoneyInput } from "@/components/forms/money-input";
import { ActionForm, DeleteButton } from "@/components/forms/action-form";
import { fieldClass } from "@/lib/form";
import { computeNetWorth } from "@/lib/net-worth";
import { getPrisma } from "@/lib/prisma";
import { formatBRL } from "@/lib/utils";
import { createPatrimonyItem, deletePatrimonyItem } from "@/server/actions/wealth";
import { requireUser } from "@/server/auth/session";

export default async function WealthPage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const [accounts, items] = await Promise.all([
    prisma.account.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
    prisma.patrimonyItem.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const total = computeNetWorth(accounts, items);

  const groups = [
    { title: "Bens e ativos", kind: "ASSET" as const, fromAccounts: accounts.filter((a) => a.type !== "CREDIT_CARD") },
    { title: "Dívidas e passivos", kind: "DEBT" as const, fromAccounts: accounts.filter((a) => a.type === "CREDIT_CARD") },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Patrimônio</h1>
      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
        <p className="text-xs text-slate-400">Patrimônio líquido</p>
        <p data-testid="wealth-net" className="text-2xl font-bold text-white">{formatBRL(total.netWorth)}</p>
        <p className="text-xs text-slate-400">
          Ativos {formatBRL(total.assets)} · Passivos {formatBRL(total.liabilities)}
        </p>
      </div>

      <ActionForm action={createPatrimonyItem} resetOnSuccess submitLabel="Adicionar" testId="wealth-form">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input name="name" aria-label="Nome" placeholder="Ex: Apartamento, Financiamento" required maxLength={100} className={fieldClass} />
          <select name="kind" aria-label="Tipo" className={fieldClass}>
            <option value="ASSET">Bem</option>
            <option value="DEBT">Dívida</option>
          </select>
          <MoneyInput name="value" aria-label="Valor" placeholder="Valor (R$)" required className={fieldClass} />
        </div>
      </ActionForm>

      {groups.map((g) => {
        const own = items.filter((i) => i.kind === g.kind);
        return (
          <section key={g.kind} className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-200">{g.title}</h2>
            {own.length + g.fromAccounts.length === 0 && <p className="text-sm text-slate-400">Nada cadastrado.</p>}
            {g.fromAccounts.map((a) => (
              <div key={a.id} className="flex justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-sm">
                <span className="text-slate-300 truncate">{a.name}</span>
                <span className="text-white">{formatBRL(Number(a.currentBalance))}</span>
              </div>
            ))}
            {own.map((i) => (
              <div key={i.id} data-testid="wealth-item" className="flex items-center justify-between gap-3 bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-sm">
                <span className="text-slate-300 truncate">{i.name}</span>
                <span className="ml-auto text-white">{formatBRL(Number(i.value))}</span>
                <DeleteButton action={deletePatrimonyItem} id={i.id} label={i.name} />
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
