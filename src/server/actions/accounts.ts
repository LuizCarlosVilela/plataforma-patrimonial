"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";

export type AccountTypeValue =
  | "CHECKING"
  | "SAVINGS"
  | "CREDIT_CARD"
  | "INVESTMENT"
  | "CASH"
  | "OTHER";

export interface AccountDTO {
  id: string;
  name: string;
  type: AccountTypeValue;
  currentBalance: number;
  currency: string;
}

export type AccountResult =
  | { ok: true; account: AccountDTO }
  | { ok: false; error: string };
export type DeleteResult = { ok: true } | { ok: false; error: string };

const accountSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da conta").max(100, "Nome muito longo"),
  type: z.enum(["CHECKING", "SAVINGS", "CREDIT_CARD", "INVESTMENT", "CASH", "OTHER"], {
    message: "Tipo de conta inválido",
  }),
  balance: z.number({ message: "Saldo inválido" }).finite("Saldo inválido"),
});

export type AccountInput = z.input<typeof accountSchema>;

function toDTO(a: {
  id: string;
  name: string;
  type: AccountTypeValue;
  currentBalance: { toString(): string };
  currency: string;
}): AccountDTO {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    currentBalance: Number(a.currentBalance.toString()),
    currency: a.currency,
  };
}

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/accounts");
}

export async function listAccounts(): Promise<AccountDTO[]> {
  const user = await requireUser();
  const rows = await getPrisma().account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(toDTO);
}

export async function createAccount(input: AccountInput): Promise<AccountResult> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  try {
    const account = await getPrisma().account.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        type: parsed.data.type,
        initialBalance: parsed.data.balance,
        currentBalance: parsed.data.balance,
      },
    });
    revalidateAll();
    return { ok: true, account: toDTO(account) };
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
    const result = await getPrisma().account.updateMany({
      where: { id, userId: user.id },
      data: {
        name: parsed.data.name,
        type: parsed.data.type,
        currentBalance: parsed.data.balance,
      },
    });
    if (result.count === 0) return { ok: false, error: "Conta não encontrada" };
    const account = await getPrisma().account.findFirst({ where: { id, userId: user.id } });
    if (!account) return { ok: false, error: "Conta não encontrada" };
    revalidateAll();
    return { ok: true, account: toDTO(account) };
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
