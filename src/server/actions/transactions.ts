"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth/session";
import { toResult } from "@/server/services/common";
import {
  createTransactions,
  editTransaction,
  removeMany,
  removeTransactions,
  setPaid,
  type InstallmentScope,
  type TransactionInput,
  type TransactionUpdate,
} from "@/server/services/transactions";

function revalidateAll() {
  revalidatePath("/", "layout");
}

async function run<T extends object>(work: (userId: string) => Promise<T>) {
  const user = await requireUser();
  const result = await toResult(() => work(user.id));
  if (result.ok) revalidateAll();
  return result;
}

/** Versão que lança erro, mantida para o formulário atual. Telas novas usam addTransaction. */
export async function createTransaction(data: TransactionInput) {
  const user = await requireUser();
  const created = await createTransactions(user.id, data);
  revalidateAll();
  return { id: created.id };
}

export async function addTransaction(input: TransactionInput) {
  return run((userId) => createTransactions(userId, input));
}

export async function updateTransaction(id: string, input: TransactionUpdate, scope?: InstallmentScope) {
  return run((userId) => editTransaction(userId, id, input, scope));
}

export async function deleteTransaction(id: string, scope?: InstallmentScope) {
  const user = await requireUser();
  await removeTransactions(user.id, id, scope);
  revalidateAll();
}

export async function removeTransactionScoped(id: string, scope?: InstallmentScope) {
  return run((userId) => removeTransactions(userId, id, scope));
}

export async function bulkDeleteTransactions(ids: string[]) {
  return run((userId) => removeMany(userId, ids));
}

export async function setTransactionsPaid(ids: string[], isPaid: boolean) {
  return run((userId) => setPaid(userId, ids, isPaid));
}
