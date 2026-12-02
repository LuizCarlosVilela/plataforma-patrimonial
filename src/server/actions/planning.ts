"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { money, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

export async function savePlan(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = {
    incomeTarget: money(formData, "incomeTarget") || 0,
    expenseTarget: money(formData, "expenseTarget") || 0,
    investmentTarget: money(formData, "investmentTarget") || 0,
  };
  if (Object.values(values).some((v) => !(v >= 0 && v <= 9_999_999_999_999))) {
    return { error: "Os valores devem ser positivos" };
  }
  await getPrisma().monthlyPlan.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...values },
    update: values,
  });
  revalidatePath("/planning");
  return { message: "Planejamento salvo" };
}
