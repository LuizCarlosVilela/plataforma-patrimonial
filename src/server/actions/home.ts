"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { HOME_SECTIONS, HOME_VERSION, homeCookieName } from "@/lib/home-sections";
import type { FormState } from "@/lib/form";
import { requireUser } from "@/server/auth/session";

export async function saveHomeSections(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const visible = HOME_SECTIONS.filter((s) => formData.get(s.id) === "on").map((s) => s.id);
  (await cookies()).set(homeCookieName(user.id), [HOME_VERSION, ...visible].join("."), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { message: "Tela inicial atualizada" };
}
