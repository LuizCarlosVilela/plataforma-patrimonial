"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";

/** Marca ou desmarca um lançamento do usuário como favorito. Não mexe em valores nem saldos. */
export async function setFavorite(id: string, favorite: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser();
  const { count } = await getPrisma().transaction.updateMany({
    where: { id, account: { userId: user.id } },
    data: { isFavorite: favorite === true },
  });
  if (!count) return { ok: false, error: "Lançamento não encontrado" };
  revalidatePath("/", "layout");
  return { ok: true };
}
