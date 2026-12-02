"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { money, text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

const MAX = 9_999_999_999_999;

function refresh() {
  revalidatePath("/wealth");
  revalidatePath("/dashboard");
}

export async function createPatrimonyItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = text(formData, "name");
  const kind = text(formData, "kind");
  const value = money(formData, "value");
  if (!name || name.length > 100) return { error: "Informe um nome com até 100 caracteres" };
  if (kind !== "ASSET" && kind !== "DEBT") return { error: "Tipo inválido" };
  if (!(value > 0 && value <= MAX)) return { error: "Informe um valor maior que zero" };
  await getPrisma().patrimonyItem.create({ data: { userId: user.id, name, kind, value } });
  refresh();
  return { message: "Item adicionado" };
}

export async function deletePatrimonyItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  await getPrisma().patrimonyItem.deleteMany({ where: { id: text(formData, "id"), userId: user.id } });
  refresh();
  return {};
}
