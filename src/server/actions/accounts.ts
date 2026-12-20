"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { toAccountDTO, type AccountDTO } from "@/lib/account";

export type AccountResult =
  | { ok: true; account: AccountDTO }
  | { ok: false; error: string };
export type DeleteResult = { ok: true } | { ok: false; error: string };

const day = z
  .number({ message: "Dia inválido" })
  .int("Dia inválido")
  .min(1, "O dia deve estar entre 1 e 31")
  .max(31, "O dia deve estar entre 1 e 31");

const accountSchema = z
  .object({
    name: z.string().trim().min(1, "Informe o nome da conta").max(100, "Nome muito longo"),
    type: z.enum(["CHECKING", "SAVINGS", "CREDIT_CARD", "INVESTMENT", "CASH", "OTHER"], {
      message: "Tipo de conta inválido",
    }),
    balance: z.number({ message: "Saldo inválido" }).finite("Saldo inválido"),
    creditLimit: z.number({ message: "Limite inválido" }).min(0, "Limite inválido").optional(),
    closingDay: day.optional(),
    dueDay: day.optional(),
    brand: z.string().max(30).optional(),
    bankName: z.string().trim().max(60, "Nome do banco muito longo").optional(),
    lastFourDigits: z
      .string()
      .regex(/^\d{4}$/, "Informe os 4 últimos dígitos do cartão")
      .optional(),
    paymentAccountId: z.string().min(1).optional(),
    isBusiness: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "CREDIT_CARD") return;
    const required = [
      ["creditLimit", "Informe o limite do cartão"],
      ["closingDay", "Informe o dia de fechamento"],
      ["dueDay", "Informe o dia de vencimento"],
    ] as const;
    for (const [key, message] of required) {
      if (data[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message });
    }
  });

export type AccountInput = z.input<typeof accountSchema>;

/** Campos de cartão; zerados quando a conta não é um cartão. */
function cardFields(data: z.output<typeof accountSchema>) {
  const isCard = data.type === "CREDIT_CARD";
  return {
    creditLimit: isCard ? data.creditLimit : null,
    closingDay: isCard ? data.closingDay : null,
    dueDay: isCard ? data.dueDay : null,
    brand: isCard ? (data.brand ?? null) : null,
    lastFourDigits: isCard ? (data.lastFourDigits ?? null) : null,
    paymentAccountId: isCard ? (data.paymentAccountId ?? null) : null,
  };
}

/** A conta que paga a fatura precisa ser do próprio usuário e não pode ser um cartão. */
async function invalidPaymentAccount(
  userId: string,
  data: z.output<typeof accountSchema>,
  selfId?: string,
): Promise<boolean> {
  if (data.type !== "CREDIT_CARD" || !data.paymentAccountId) return false;
  if (data.paymentAccountId === selfId) return true;
  const found = await getPrisma().account.findFirst({
    where: { id: data.paymentAccountId, userId, type: { not: "CREDIT_CARD" } },
    select: { id: true },
  });
  return !found;
}

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
}

export async function listAccounts(options?: { includeArchived?: boolean }): Promise<AccountDTO[]> {
  const user = await requireUser();
  const rows = await getPrisma().account.findMany({
    where: { userId: user.id, ...(options?.includeArchived ? {} : { archivedAt: null }) },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toAccountDTO);
}

export async function createAccount(input: AccountInput): Promise<AccountResult> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  try {
    if (await invalidPaymentAccount(user.id, parsed.data)) {
      return { ok: false, error: "Conta de pagamento inválida" };
    }
    const account = await getPrisma().account.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        type: parsed.data.type,
        isBusiness: parsed.data.isBusiness ?? false,
        initialBalance: parsed.data.balance,
        currentBalance: parsed.data.balance,
        bankName: parsed.data.bankName || null,
        ...cardFields(parsed.data),
      },
    });
    revalidateAll();
    return { ok: true, account: toAccountDTO(account) };
  } catch {
    return { ok: false, error: "Não foi possível criar a conta" };
  }
}

export async function updateAccount(id: string, input: AccountInput): Promise<AccountResult> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  try {
    if (await invalidPaymentAccount(user.id, parsed.data, id)) {
      return { ok: false, error: "Conta de pagamento inválida" };
    }
    // Trocar cartão <-> conta com histórico quebraria o sentido do saldo.
    const current = await getPrisma().account.findFirst({
      where: { id, userId: user.id },
      select: { type: true, _count: { select: { transactions: true, transfersIn: true, invoicePayments: true, paidInvoices: true } } },
    });
    if (
      current &&
      (current.type === "CREDIT_CARD") !== (parsed.data.type === "CREDIT_CARD") &&
      Object.values(current._count).some((n) => n > 0)
    ) {
      return { ok: false, error: "Esta conta já tem lançamentos; crie outra para mudar entre conta e cartão" };
    }
    const result = await getPrisma().account.updateMany({
      where: { id, userId: user.id },
      data: {
        name: parsed.data.name,
        type: parsed.data.type,
        isBusiness: parsed.data.isBusiness,
        currentBalance: parsed.data.balance,
        bankName: parsed.data.bankName || null,
        ...cardFields(parsed.data),
      },
    });
    if (result.count === 0) return { ok: false, error: "Conta não encontrada" };
    // Se a conta virou cartão, ela deixa de poder pagar a fatura de outros cartões.
    if (parsed.data.type === "CREDIT_CARD") {
      await getPrisma().account.updateMany({
        where: { paymentAccountId: id, userId: user.id },
        data: { paymentAccountId: null },
      });
    }
    const account = await getPrisma().account.findFirst({ where: { id, userId: user.id } });
    if (!account) return { ok: false, error: "Conta não encontrada" };
    revalidateAll();
    return { ok: true, account: toAccountDTO(account) };
  } catch {
    return { ok: false, error: "Não foi possível atualizar a conta" };
  }
}

export async function deleteAccount(id: string): Promise<DeleteResult> {
  const user = await requireUser();
  try {
    const result = await getPrisma().account.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) return { ok: false, error: "Conta não encontrada" };
    revalidateAll();
    revalidatePath("/transactions");
    return { ok: true };
  } catch {
    return { ok: false, error: "Não foi possível excluir a conta (verifique transações vinculadas)" };
  }
}

/** Arquiva ou reativa conta/cartão. O histórico é mantido. */
export async function setAccountArchived(id: string, archived: boolean): Promise<DeleteResult> {
  const user = await requireUser();
  if (typeof id !== "string" || typeof archived !== "boolean") return { ok: false, error: "Dados inválidos" };
  const { count } = await getPrisma().account.updateMany({
    where: { id, userId: user.id },
    data: { archivedAt: archived ? new Date() : null },
  });
  if (!count) return { ok: false, error: "Conta não encontrada" };
  revalidatePath("/", "layout");
  return { ok: true };
}
