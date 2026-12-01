import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/server/advisor/session";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const conv = await prisma.chatConversation.findFirst({
      where: { id, userId },
      select: {
        id: true,
        title: true,
        messages: {
          orderBy: { createdAt: "asc" },
          select: { id: true, role: true, content: true, toolsUsed: true, createdAt: true },
        },
      },
    });
    if (!conv) return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 });
    return NextResponse.json(conv);
  }

  const conversations = await prisma.chatConversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 30,
    select: { id: true, title: true, updatedAt: true },
  });
  return NextResponse.json({ conversations });
}

export async function DELETE(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Informe o id da conversa" }, { status: 400 });

  // Checagem de dono embutida no filtro: só apaga se a conversa pertence ao usuário.
  const result = await prisma.chatConversation.deleteMany({ where: { id, userId } });
  if (result.count === 0) return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
