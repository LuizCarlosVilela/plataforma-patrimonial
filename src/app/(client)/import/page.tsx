import { ImportForm } from "@/components/import/import-form";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";

export default async function ImportPage() {
  const user = await requireUser();
  const accounts = await getPrisma().account.findMany({
    where: { userId: user.id, archivedAt: null },
    select: { id: true, name: true, type: true },
    orderBy: { name: "asc" },
  });
  return (
    <div className="space-y-4 max-w-3xl">
      <h1 className="text-xl font-bold text-white">Importar extrato</h1>
      <p className="text-sm text-slate-400">
        Envie o arquivo OFX ou CSV do banco, confira a prévia e confirme. O saldo da conta (ou a fatura do cartão) é
        atualizado com os lançamentos importados.
      </p>
      <ImportForm accounts={accounts} />
    </div>
  );
}
