"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

function refresh() {
  revalidatePath("/categories");
  revalidatePath("/transactions");
}

export async function createCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const prisma = getPrisma();
  const name = text(formData, "name");
  const parentId = text(formData, "parentId") || null;
  if (!name || name.length > 50) return { error: "Informe um nome com até 50 caracteres" };
  if (parentId) {
    // Só um nível de subcategoria, sob categoria padrão ou do próprio usuário.
    const parent = await prisma.category.findFirst({
      where: { id: parentId, parentId: null, OR: [{ userId: null }, { userId: user.id }] },
      select: { id: true },
    });
    if (!parent) return { error: "Categoria principal inválida" };
  }
  await prisma.category.create({ data: { userId: user.id, name, parentId } });
  refresh();
  return { message: "Categoria criada" };
}

export async function deleteCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  // Categorias padrão (userId nulo) nunca são excluídas aqui.
  await getPrisma().category.deleteMany({ where: { id: text(formData, "id"), userId: user.id } });
  refresh();
  return {};
}
