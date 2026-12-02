"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { isValidCpf, text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = text(formData, "name");
  const cpf = text(formData, "cpf").replace(/\D/g, "");
  const phone = text(formData, "phone").replace(/\D/g, "");
  const birth = text(formData, "birthDate");
  const occupation = text(formData, "occupation");
  const maritalStatus = text(formData, "maritalStatus");

  if (!name || name.length > 100) return { error: "Informe seu nome" };
  if (cpf && !isValidCpf(cpf)) return { error: "CPF inválido" };
  if (phone && (phone.length < 10 || phone.length > 11)) return { error: "Celular inválido: informe DDD e número" };
  if (occupation.length > 80 || maritalStatus.length > 30) return { error: "Texto muito longo" };
  const birthDate = birth ? new Date(`${birth}T00:00:00Z`) : null;
  if (birthDate && (Number.isNaN(birthDate.getTime()) || birthDate > new Date())) {
    return { error: "Data de nascimento inválida" };
  }

  await getPrisma().user.update({
    where: { id: user.id },
    data: {
      name,
      cpf: cpf || null,
      phone: phone || null,
      birthDate,
      occupation: occupation || null,
      maritalStatus: maritalStatus || null,
    },
  });
  revalidatePath("/profile");
  return { message: "Perfil atualizado" };
}
