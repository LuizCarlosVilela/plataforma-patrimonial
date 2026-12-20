"use server";

import { revalidatePath } from "next/cache";
import { findDuplicateCategory, moveInOrder, sortByOrder, type CategoryKindValue } from "@/lib/category";
import { getPrisma } from "@/lib/prisma";
import { text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

function refresh() {
  revalidatePath("/", "layout");
}

/** Categorias padrão e do usuário, inclusive arquivadas. */
function visibleCategories(userId: string) {
  return getPrisma().category.findMany({
    where: { OR: [{ userId: null }, { userId }] },
    select: { id: true, userId: true, name: true, kind: true, archivedAt: true },
  });
}

function duplicateError(found: { archivedAt: Date | null }): FormState {
  return { error: found.archivedAt ? "Já existe uma categoria arquivada com esse nome. Reative-a." : "Já existe uma categoria com esse nome" };
}

/** kind/color/icon opcionais: campo ausente no formulário não é alterado. */
function extras(formData: FormData): { error: string } | { kind?: "INCOME" | "EXPENSE" | null; color?: string | null; icon?: string | null } {
  const data: { kind?: "INCOME" | "EXPENSE" | null; color?: string | null; icon?: string | null } = {};
  if (formData.has("kind")) {
    const kind = text(formData, "kind");
    if (kind && kind !== "INCOME" && kind !== "EXPENSE") return { error: "Tipo inválido" };
    data.kind = (kind || null) as "INCOME" | "EXPENSE" | null;
  }
  if (formData.has("color")) {
    const color = text(formData, "color");
    if (color && !/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Cor inválida" };
    data.color = color || null;
  }
  if (formData.has("icon")) {
    const icon = text(formData, "icon");
    if (icon.length > 40) return { error: "Ícone inválido" };
    data.icon = icon || null;
  }
  return data;
}

export async function createCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const prisma = getPrisma();
  const name = text(formData, "name");
  const parentId = text(formData, "parentId") || null;
  if (!name || name.length > 50) return { error: "Informe um nome com até 50 caracteres" };
  const data = extras(formData);
  if ("error" in data) return data;
  if (parentId) {
    // Só um nível de subcategoria, sob categoria padrão ou do próprio usuário.
    const parent = await prisma.category.findFirst({
      where: { id: parentId, parentId: null, archivedAt: null, OR: [{ userId: null }, { userId: user.id }] },
      select: { kind: true },
    });
    if (!parent) return { error: "Categoria principal inválida" };
    // A subcategoria segue o tipo da principal.
    if (parent.kind) data.kind = parent.kind;
  }
  const duplicate = findDuplicateCategory(await visibleCategories(user.id), { name, kind: (data.kind ?? null) as CategoryKindValue });
  if (duplicate) return duplicateError(duplicate);
  await prisma.category.create({ data: { userId: user.id, name, parentId, ...data } });
  refresh();
  return { message: "Categoria criada" };
}

/** Campos: id, name e opcionalmente kind, color, icon. Categorias padrão não mudam. */
export async function updateCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = text(formData, "name");
  if (!name || name.length > 50) return { error: "Informe um nome com até 50 caracteres" };
  const data = extras(formData);
  if ("error" in data) return data;
  const id = text(formData, "id");
  const categories = await visibleCategories(user.id);
  const current = categories.find((c) => c.id === id && c.userId === user.id);
  if (!current) return { error: "Categoria não encontrada" };
  const kind = data.kind === undefined ? current.kind : data.kind;
  // Repetidas já existentes continuam editáveis (cor, ícone) enquanto nome e tipo não mudam.
  if (name !== current.name || kind !== current.kind) {
    const duplicate = findDuplicateCategory(categories, { id, name, kind });
    if (duplicate) return duplicateError(duplicate);
  }
  const { count } = await getPrisma().category.updateMany({ where: { id, userId: user.id }, data: { name, ...data } });
  if (!count) return { error: "Categoria não encontrada" };
  if (data.kind !== undefined) {
    await getPrisma().category.updateMany({ where: { parentId: id, userId: user.id }, data: { kind: data.kind } });
  }
  refresh();
  return { message: "Categoria atualizada" };
}

/** Campos: id e archived ("true" arquiva, "false" reativa). Vale também para as subcategorias. */
export async function archiveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = text(formData, "id");
  const archivedAt = text(formData, "archived") === "false" ? null : new Date();
  const { count } = await getPrisma().category.updateMany({
    where: { userId: user.id, OR: [{ id }, { parentId: id }] },
    data: { archivedAt },
  });
  if (!count) return { error: "Categoria não encontrada" };
  refresh();
  return {};
}

export async function deleteCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  // Categorias padrão (userId nulo) nunca são excluídas aqui.
  await getPrisma().category.deleteMany({ where: { id: text(formData, "id"), userId: user.id } });
  refresh();
  return {};
}

/**
 * Move uma categoria uma posição entre as irmãs que aparecem na mesma aba. A ordem é do usuário:
 * categorias padrão também podem ser reordenadas sem afetar outras pessoas.
 */
export async function moveCategory(id: string, siblings: string[], direction: "up" | "down"): Promise<void> {
  const user = await requireUser();
  const prisma = getPrisma();
  if (direction !== "up" && direction !== "down") return;
  const [categories, row] = await Promise.all([
    visibleCategories(user.id),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { categoryOrder: true } }),
  ]);
  const known = new Set(categories.map((c) => c.id));
  const list = [...new Set(siblings)].filter((s) => known.has(s));
  // A ordem atual completa: sem ela, mover uma categoria levaria as não ordenadas para o fim.
  const byName = categories.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const order = sortByOrder(byName, row.categoryOrder).map((c) => c.id);
  await prisma.user.update({ where: { id: user.id }, data: { categoryOrder: moveInOrder(order, list, id, direction) } });
  refresh();
}
