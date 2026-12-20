"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { toAccountDTO, type AccountDTO } from "@/lib/account";
import { deletionImpact, editAccount, insertAccount, removeAccount, type AccountInput, type AccountUpdate } from "@/server/services/accounts";
import { toResult } from "@/server/services/common";

export type AccountResult =
  | { ok: true; account: AccountDTO }
  | { ok: false; error: string };
export type DeleteResult = { ok: true } | { ok: false; error: string };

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
  const result = await toResult(async () => ({ account: toAccountDTO(await insertAccount(user.id, input)) }));
  if (result.ok) revalidateAll();
  return result;
}

export async function updateAccount(id: string, input: AccountUpdate): Promise<AccountResult> {
  const user = await requireUser();
  const result = await toResult(async () => ({ account: toAccountDTO(await editAccount(user.id, id, input)) }));
  if (result.ok) revalidateAll();
  return result;
}

/** O que a exclusão apagaria, para avisar antes. */
export async function getAccountImpact(id: string) {
  const user = await requireUser();
  return toResult(async () => ({ impact: await deletionImpact(user.id, id) }));
}

export async function deleteAccount(id: string): Promise<DeleteResult> {
  const user = await requireUser();
  const result = await toResult(async () => {
    await removeAccount(user.id, id);
    return {};
  });
  if (result.ok) revalidatePath("/", "layout");
  return result;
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
