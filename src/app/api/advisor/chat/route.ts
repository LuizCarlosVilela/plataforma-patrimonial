import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/server/advisor/session";
import { runAdvisor, type ChatTurn } from "@/server/advisor/llm";

export const runtime = "nodejs";
export const maxDuration = 60;

const bodySchema = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationId: z.string().min(1).optional(),
});

// Rate limit simples em memória (por instância): 20 mensagens / minuto / usuário.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(userId, recent);
    return true;
  }
  recent.push(now);
  hits.set(userId, recent);
  return false;
}

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (rateLimited(userId)) {
    return NextResponse.json({ error: "Muitas mensagens. Aguarde um instante." }, { status: 429 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Mensagem inválida" }, { status: 400 });
  }
  const { message, conversationId } = parsed.data;

  let convId = conversationId;
  if (convId) {
    const owned = await prisma.chatConversation.findFirst({
      where: { id: convId, userId },
      select: { id: true },
    });
    if (!owned) return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 });
  } else {
    const created = await prisma.chatConversation.create({
      data: { userId, title: message.slice(0, 60) },
      select: { id: true },
    });
    convId = created.id;
  }

  const past = await prisma.chatMessage.findMany({
    where: { conversationId: convId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { role: true, content: true },
  });
  const history: ChatTurn[] = [
    ...past.reverse().map((m) => ({
      role: (m.role === "assistant" ? "assistant" : "user") as ChatTurn["role"],
      content: m.content,
    })),
    { role: "user", content: message },
  ];

  await prisma.chatMessage.create({
    data: { conversationId: convId, role: "user", content: message },
  });

  let reply: Awaited<ReturnType<typeof runAdvisor>>;
  try {
    reply = await runAdvisor(history, userId);
  } catch {
    return NextResponse.json({ error: "O concierge está indisponível no momento. Tente novamente." }, { status: 500 });
  }

  await prisma.chatMessage.create({
    data: {
      conversationId: convId,
      role: "assistant",
      content: reply.content,
      toolsUsed: reply.toolsUsed,
    },
  });
  await prisma.chatConversation.update({ where: { id: convId }, data: { updatedAt: new Date() } });

  return NextResponse.json({
    conversationId: convId,
    reply: reply.content,
    toolsUsed: reply.toolsUsed,
    mode: reply.mode,
  });
}
