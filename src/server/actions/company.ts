"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { isValidCnpj, text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

export async function saveCompany(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const companyName = text(formData, "companyName");
  const cnpj = text(formData, "cnpj").toUpperCase().replace(/[^0-9A-Z]/g, "");

  if (companyName.length > 120) return { error: "Razão social muito longa" };
  if (cnpj && !isValidCnpj(cnpj)) return { error: "CNPJ inválido" };

  await getPrisma().user.update({
    where: { id: user.id },
    data: { companyName: companyName || null, cnpj: cnpj || null },
  });
  revalidatePath("/profile");
  return { message: "Dados da empresa salvos" };
}
