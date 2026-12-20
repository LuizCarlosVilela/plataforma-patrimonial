"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { id, toResult, UserError } from "@/server/services/common";

async function run<T extends object>(work: (userId: string) => Promise<T>) {
  const user = await requireUser();
  const result = await toResult(() => work(user.id));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

const tagSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da tag").max(30, "Use até 30 caracteres"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida").nullish(),
});

async function checkName(userId: string, name: string, selfId?: string) {
  const found = await getPrisma().tag.findFirst({
    where: { userId, name: { equals: name, mode: "insensitive" }, ...(selfId ? { id: { not: selfId } } : {}) },
    select: { id: true },
  });
  if (found) throw new UserError("Você já tem uma tag com esse nome");
}

export async function createTag(input: z.input<typeof tagSchema>) {
  return run(async (userId) => {
    const data = tagSchema.parse(input);
    await checkName(userId, data.name);
    const tag = await getPrisma().tag.create({ data: { userId, name: data.name, color: data.color ?? null } });
    return { id: tag.id };
  });
}

export async function updateTag(tagId: string, input: z.input<typeof tagSchema>) {
  return run(async (userId) => {
    const data = tagSchema.parse(input);
    await checkName(userId, data.name, id.parse(tagId));
    const { count } = await getPrisma().tag.updateMany({ where: { id: tagId, userId }, data });
    if (!count) throw new UserError("Tag não encontrada");
    return {};
  });
}

export async function deleteTag(tagId: string) {
  return run(async (userId) => {
    const { count } = await getPrisma().tag.deleteMany({ where: { id: id.parse(tagId), userId } });
    if (!count) throw new UserError("Tag não encontrada");
    return {};
  });
}
