import { TOOL_DEFS, executeTool } from "./tools";

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type AdvisorReply = { content: string; toolsUsed: string[]; mode: "llm" | "fallback" };

const GATEWAY_URL = process.env.AI_GATEWAY_URL ?? "https://ai-gateway.vercel.sh/v1/chat/completions";
const MODEL = process.env.ADVISOR_MODEL ?? "anthropic/claude-sonnet-4-5";
const MAX_STEPS = 5;

const SYSTEM_PROMPT = `Você é o Advisor, concierge financeiro da Plataforma Patrimonial.
- Responda sempre em português do Brasil, de forma clara, cordial e objetiva.
- Use SOMENTE dados obtidos pelas ferramentas; nunca invente valores. Se faltar dado, diga isso.
- Formate valores em R$ (ex.: R$ 1.234,56) e datas em dd/mm/aaaa.
- Você informa e analisa; não faz recomendações de investimento específicas nem promete rentabilidade. Para decisões relevantes, sugira falar com o assessor humano.
- Hoje é ${new Date().toISOString().slice(0, 10)}.`;

type GwMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
};

export async function runAdvisor(history: ChatTurn[], userId: string): Promise<AdvisorReply> {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) return fallbackReply(history, userId);

  const messages: GwMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history.map((m) => ({ role: m.role, content: m.content }) as GwMessage),
  ];
  const toolsUsed: string[] = [];

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const res = await fetch(GATEWAY_URL, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: MODEL, messages, tools: TOOL_DEFS, temperature: 0.2 }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`gateway ${res.status}`);
      const data = await res.json();
      const msg = data.choices?.[0]?.message as GwMessage | undefined;
      if (!msg) throw new Error("resposta vazia");

      if (!msg.tool_calls?.length) {
        return { content: msg.content?.trim() || "Não consegui gerar uma resposta.", toolsUsed, mode: "llm" };
      }

      messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
      for (const call of msg.tool_calls) {
        let args: unknown = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {}
        toolsUsed.push(call.function.name);
        const result = await executeTool(call.function.name, args, userId).catch(() => ({ error: "falha na ferramenta" }));
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    return { content: "Não consegui concluir a consulta. Tente reformular a pergunta.", toolsUsed, mode: "llm" };
  } catch (err) {
    console.warn("[advisor] gateway falhou, usando fallback:", err instanceof Error ? err.message : "erro");
    return fallbackReply(history, userId);
  }
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Fallback determinístico (sem LLM): roteia por palavras-chave. */
async function fallbackReply(history: ChatTurn[], userId: string): Promise<AdvisorReply> {
  const q = (history.filter((m) => m.role === "user").at(-1)?.content ?? "").toLowerCase();
  const toolsUsed: string[] = [];

  if (/meta|objetivo/.test(q)) {
    toolsUsed.push("get_goals");
    const goals = (await executeTool("get_goals", {}, userId)) as { title: string; progress: number; remaining: number }[];
    if (!goals.length) return { content: "Você ainda não tem metas cadastradas.", toolsUsed, mode: "fallback" };
    return {
      content: "Suas metas:\n" + goals.map((g) => `• ${g.title}: ${g.progress}% (faltam ${brl(g.remaining)})`).join("\n"),
      toolsUsed,
      mode: "fallback",
    };
  }
  if (/gast|despesa|receita|transa|extrato|mês|mes/.test(q)) {
    toolsUsed.push("query_transactions");
    const r = (await executeTool("query_transactions", {}, userId)) as {
      totals: { income: number; expense: number; investment: number; balance: number };
      expensesByCategory: { category: string; total: number }[];
    };
    const top = r.expensesByCategory.slice(0, 3).map((c) => `${c.category} (${brl(c.total)})`).join(", ");
    return {
      content: `Neste mês: receitas ${brl(r.totals.income)}, despesas ${brl(r.totals.expense)}${r.totals.investment ? ` (incluindo ${brl(r.totals.investment)} em investimentos)` : ""}, saldo ${brl(r.totals.balance)}.${top ? ` Maiores gastos: ${top}.` : ""}`,
      toolsUsed,
      mode: "fallback",
    };
  }
  if (/conta|saldo|banco|cart/.test(q)) {
    toolsUsed.push("list_accounts");
    const accs = (await executeTool("list_accounts", {}, userId)) as { name: string; balance: number }[];
    return {
      content: accs.length ? "Suas contas:\n" + accs.map((a) => `• ${a.name}: ${brl(a.balance)}`).join("\n") : "Nenhuma conta cadastrada.",
      toolsUsed,
      mode: "fallback",
    };
  }
  toolsUsed.push("get_net_worth");
  const nw = (await executeTool("get_net_worth", {}, userId)) as { netWorth: number; totalAssets: number; totalLiabilities: number };
  return {
    content: `Seu patrimônio líquido é ${brl(nw.netWorth)} (ativos ${brl(nw.totalAssets)}, passivos ${brl(nw.totalLiabilities)}). Pergunte também sobre gastos, contas ou metas.`,
    toolsUsed,
    mode: "fallback",
  };
}
