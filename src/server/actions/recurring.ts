"use server";

import { revalidatePath } from "next/cache";
import { getPrisma } from "@/lib/prisma";
import { text, type FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

export async function deleteRecurring(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  await getPrisma().recurringRule.deleteMany({ where: { id: text(formData, "id"), account: { userId: user.id } } });
  revalidatePath("/transactions");
  return {};
}
