import Link from "next/link";
import { notFound } from "next/navigation";
import { computeNetWorth } from "@/lib/net-worth";
import { monthRange, parseMonth, totals } from "@/lib/finance";
import { goalProgress } from "@/lib/goal";
import { maskCnpj } from "@/lib/masks";
import { getPrisma } from "@/lib/prisma";
import { formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getFlow } from "@/server/queries/finance";

export const dynamic = "force-dynamic";

export default async function AdvisorClientPage({ params }: { params: Promise<{ id: string }> }) {
  const advisor = await requireUser();
  const { id } = await params;
  const prisma = getPrisma();
  // O filtro por advisorId impede ver quem não autorizou este consultor. CPF e telefone não são lidos.
  const client = await prisma.user.findFirst({
    where: { id, advisorId: advisor.id },
    select: {
      id: true,
      name: true,
      email: true,
      companyName: true,
      cnpj: true,
      accounts: { select: { type: true, currentBalance: true, isBusiness: true } },
      patrimonyItems: { select: { kind: true, value: true } },
      goals: { include: { account: { select: { currentBalance: true } } } },
    },
  });
  if (!client) notFound();

  await prisma.advisorAuditLog.create({ data: { advisorId: advisor.id, clientId: client.id, action: "VIEW_CLIENT" } });

  const month = totals(await getFlow(client.id, monthRange(parseMonth(undefined))));
  const accountsOf = (business: boolean) =>
    computeNetWorth(client.accounts.filter((a) => a.isBusiness === business), []).netWorth;
  const cards = [
    { label: "Patrimônio líquido", value: computeNetWorth(client.accounts, client.patrimonyItems).netWorth },
    { label: "Contas pessoais", value: accountsOf(false) },
    { label: "Contas da empresa", value: accountsOf(true) },
    { label: "Receitas do mês", value: month.income },
    { label: "Despesas do mês", value: month.expense },
    { label: "Investimentos do mês", value: month.investment },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/clients" className="text-sm text-indigo-400 hover:underline">← Clientes</Link>
        <h1 className="text-2xl font-bold text-slate-100 mt-2">{client.name}</h1>
        <p className="text-sm text-slate-400">{client.email}</p>
        {(client.companyName || client.cnpj) && (
          <p className="text-sm text-slate-400" data-testid="client-company">
            {client.companyName} {client.cnpj && `· CNPJ ${maskCnpj(client.cnpj)}`}
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400">{c.label}</p>
            <p className="text-lg font-bold text-slate-100">{formatBRL(c.value)}</p>
          </div>
        ))}
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-slate-100">Metas</h2>
        {client.goals.length === 0 && <p className="text-sm text-slate-400">Nenhuma meta cadastrada.</p>}
        {client.goals.map((g) => (
          <div key={g.id} className="flex justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3 text-sm">
            <span className="text-slate-100 truncate">{g.title}</span>
            <span className="text-slate-400 shrink-0">
              {formatBRL(goalProgress(g).currentAmount)} de {formatBRL(Number(g.targetAmount))}
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
