"use server";

import { text, type FormState } from "@/lib/form";
import { deleteTransaction } from "./transactions";

export async function removeTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    await deleteTransaction(text(formData, "id"));
    return {};
  } catch {
    return { error: "Não foi possível excluir" };
  }
}
