"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

/** O próprio cliente autoriza o acesso, informando o e-mail do consultor. */
export async function linkAdvisor(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.role !== "CLIENT") return { error: "Somente clientes podem vincular um consultor" };
  const email = text(formData, "advisorEmail").toLowerCase();
  if (formData.get("consent") !== "on") return { error: "Marque a autorização para continuar" };

  const advisor = await getPrisma().user.findFirst({
    where: { email, role: "ADVISOR" },
    select: { id: true },
  });
  if (!advisor) return { error: "Consultor não encontrado com esse e-mail" };

  await getPrisma().user.update({
    where: { id: user.id },
    data: { advisorId: advisor.id, advisorConsentAt: new Date() },
  });
  revalidatePath("/profile");
  return { message: "Consultor vinculado" };
}

export async function unlinkAdvisor(): Promise<FormState> {
  const user = await requireUser();
  await getPrisma().user.update({
    where: { id: user.id },
    data: { advisorId: null, advisorConsentAt: null },
  });
  revalidatePath("/profile");
  return { message: "Acesso do consultor removido" };
}
