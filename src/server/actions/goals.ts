"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPrisma } from "@/lib/prisma";
import { requireUser } from "@/server/auth/session";
import { goalProgress } from "@/lib/goal";

export interface GoalDTO {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string | null;
  status: "IN_PROGRESS" | "COMPLETED" | "PAUSED";
  accountName: string | null;
}

export type GoalResult = { ok: true; goal: GoalDTO } | { ok: false; error: string };
export type GoalDeleteResult = { ok: true } | { ok: false; error: string };

const goalSchema = z.object({
  title: z.string().trim().min(1, "Informe o título da meta").max(100, "Título muito longo"),
  targetAmount: z
    .number({ message: "Valor alvo inválido" })
    .finite("Valor alvo inválido")
    .positive("O valor alvo deve ser maior que zero"),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
    .optional()
    .or(z.literal("")),
  accountId: z.string().optional(),
});

export type GoalInput = z.input<typeof goalSchema>;

const amountSchema = z
  .number({ message: "Valor inválido" })
  .finite("Valor inválido")
  .positive("O valor deve ser maior que zero");

function toDTO(g: {
  id: string;
  title: string;
  targetAmount: { toString(): string };
  currentAmount: { toString(): string };
  targetDate: Date | null;
  status: "IN_PROGRESS" | "COMPLETED" | "PAUSED";
  account?: { name: string; currentBalance: { toString(): string } } | null;
}): GoalDTO {
  const progress = goalProgress(g);
  return {
    id: g.id,
    title: g.title,
    targetAmount: Number(g.targetAmount.toString()),
    currentAmount: progress.currentAmount,
    targetDate: g.targetDate ? g.targetDate.toISOString().slice(0, 10) : null,
    status: progress.status,
    accountName: g.account?.name ?? null,
  };
}

function revalidateAll() {
  revalidatePath("/dashboard");
  revalidatePath("/goals");
}

export async function listGoals(): Promise<GoalDTO[]> {
  const user = await requireUser();
  const rows = await getPrisma().goal.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { account: { select: { name: true, currentBalance: true } } },
  });
  return rows.map(toDTO);
}

export async function createGoal(input: GoalInput): Promise<GoalResult> {
  const user = await requireUser();
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  const accountId = parsed.data.accountId || null;
  if (accountId) {
    const owned = await getPrisma().account.findFirst({
      where: { id: accountId, userId: user.id, type: { not: "CREDIT_CARD" } },
      select: { id: true },
    });
    if (!owned) return { ok: false, error: "Conta inválida" };
  }
  try {
    const goal = await getPrisma().goal.create({
      include: { account: { select: { name: true, currentBalance: true } } },
      data: {
        userId: user.id,
        accountId,
        title: parsed.data.title,
        targetAmount: parsed.data.targetAmount,
        targetDate: parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T00:00:00.000Z`) : null,
      },
    });
    revalidateAll();
    return { ok: true, goal: toDTO(goal) };
  } catch {
    return { ok: false, error: "Não foi possível criar a meta" };
  }
}

export async function updateGoal(id: string, input: GoalInput): Promise<GoalResult> {
  const user = await requireUser();
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  }
  try {
    const result = await getPrisma().goal.updateMany({
      where: { id, userId: user.id },
      data: {
        title: parsed.data.title,
        targetAmount: parsed.data.targetAmount,
        targetDate: parsed.data.targetDate ? new Date(`${parsed.data.targetDate}T00:00:00.000Z`) : null,
      },
    });
    if (result.count === 0) return { ok: false, error: "Meta não encontrada" };
    const goal = await getPrisma().goal.findFirst({
      where: { id, userId: user.id },
      include: { account: { select: { name: true, currentBalance: true } } },
    });
    if (!goal) return { ok: false, error: "Meta não encontrada" };
    revalidateAll();
    return { ok: true, goal: toDTO(goal) };
  } catch {
    return { ok: false, error: "Não foi possível atualizar a meta" };
  }
}

export async function deleteGoal(id: string): Promise<GoalDeleteResult> {
  const user = await requireUser();
  try {
    const result = await getPrisma().goal.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) return { ok: false, error: "Meta não encontrada" };
    revalidateAll();
    return { ok: true };
  } catch {
    return { ok: false, error: "Não foi possível excluir a meta" };
  }
}

export async function addToGoal(id: string, amount: number): Promise<GoalResult> {
  const user = await requireUser();
  const parsed = amountSchema.safeParse(amount);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Valor inválido" };
  }
  try {
    const prisma = getPrisma();
    const goal = await prisma.goal.findFirst({ where: { id, userId: user.id } });
    if (!goal) return { ok: false, error: "Meta não encontrada" };
    if (goal.accountId) return { ok: false, error: "Esta meta acompanha o saldo de uma conta" };
    const newAmount = Number(goal.currentAmount.toString()) + parsed.data;
    const status = newAmount >= Number(goal.targetAmount.toString()) ? "COMPLETED" : "IN_PROGRESS";
    const result = await prisma.goal.updateMany({
      where: { id, userId: user.id },
      data: { currentAmount: newAmount, status },
    });
    if (result.count === 0) return { ok: false, error: "Meta não encontrada" };
    const updated = await prisma.goal.findFirst({ where: { id, userId: user.id } });
    if (!updated) return { ok: false, error: "Meta não encontrada" };
    revalidateAll();
    return { ok: true, goal: toDTO(updated) };
  } catch {
    return { ok: false, error: "Não foi possível registrar o aporte" };
  }
}
