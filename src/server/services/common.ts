import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";

/** Erro cuja mensagem pode ser mostrada ao usuário. */
export class UserError extends Error {}

export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

export async function toResult<T extends object>(run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, ...(await run()) };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Dados inválidos" };
    console.error(error);
    return { ok: false, error: "Não foi possível concluir a operação" };
  }
}

export const id = z.string({ message: "Identificador inválido" }).min(1, "Identificador inválido").max(100);

export const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "Mês inválido");

export const money = z
  .number({ message: "Valor inválido" })
  .finite("Valor inválido")
  .max(9_999_999_999_999, "Valor muito alto")
  .transform((v) => Math.round(v * 100) / 100)
  .refine((v) => v > 0, "O valor deve ser maior que zero");

/** "YYYY-MM-DD" ou ISO; vale o dia. */
export const day = z
  .string({ message: "Data inválida" })
  .regex(/^20\d{2}-\d{2}-\d{2}(T[\d:.]+Z)?$/, "Data inválida")
  .transform((v, ctx) => {
    const date = new Date(`${v.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== v.slice(0, 10)) {
      ctx.addIssue({ code: "custom", message: "Data inválida" });
      return z.NEVER;
    }
    return date;
  });

/**
 * Transação que movimenta saldos. Trava as contas do usuário para que duas operações
 * simultâneas (editar, excluir, pagar fatura) não apliquem o mesmo ajuste duas vezes.
 */
export function moneyTransaction<T>(userId: string, run: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return getPrisma().$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM accounts WHERE user_id = ${userId} ORDER BY id FOR UPDATE`;
      return run(tx);
    },
    { maxWait: 10_000, timeout: 20_000 },
  );
}

export async function applyDeltas(tx: Prisma.TransactionClient, deltas: Map<string, number>): Promise<void> {
  for (const [accountId, delta] of deltas) {
    await tx.account.update({ where: { id: accountId }, data: { currentBalance: { increment: delta } } });
  }
}
