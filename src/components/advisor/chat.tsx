"use client";

import { useEffect, useRef, useState } from "react";
import { History, Send, Sparkles, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "assistant"; content: string; toolsUsed?: string[] };
type ConversationItem = { id: string; title: string; updatedAt: string };
type ConversationDetail = { id: string; messages: Msg[] };

const SUGGESTIONS = [
  "Qual é o meu patrimônio líquido?",
  "Quanto gastei este mês?",
  "Como estão minhas metas?",
  "Resuma minhas contas",
];

const STORAGE_KEY = "concierge:conversationId";

export function ConciergeChat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [fallback, setFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const endRef = useRef<HTMLDivElement>(null);

  async function openConversation(id: string): Promise<boolean> {
    try {
      const r = await fetch(`/api/advisor/conversations?id=${encodeURIComponent(id)}`);
      if (!r.ok) return false;
      const c = (await r.json()) as ConversationDetail;
      setConversationId(c.id);
      setMessages(c.messages.map((m) => ({ role: m.role, content: m.content, toolsUsed: m.toolsUsed })));
      setError(null);
      return true;
    } catch {
      return false;
    }
  }

  async function loadList() {
    try {
      const r = await fetch("/api/advisor/conversations");
      if (!r.ok) return;
      const data = (await r.json()) as { conversations: ConversationItem[] };
      setConversations(data.conversations);
    } catch {
      // lista é opcional; ignora falhas de rede
    }
  }

  useEffect(() => {
    let id: string | null = null;
    try {
      id = localStorage.getItem(STORAGE_KEY);
    } catch {}
    if (!id) return;
    const saved = id;
    // Retomada da conversa salva: sincroniza com o localStorage (sistema externo).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void openConversation(saved).then((ok) => {
      if (!ok) {
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {}
      }
    });
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  function friendlyError(status: number | null, apiMessage?: string): string {
    if (status === null) return "Sem conexão com o servidor. Verifique sua internet e tente novamente.";
    if (status === 401) return "Sua sessão expirou. Entre novamente para continuar.";
    if (status === 429) return apiMessage ?? "Muitas mensagens em pouco tempo. Aguarde um instante e tente de novo.";
    if (status >= 500) return "O concierge está indisponível no momento. Tente novamente em instantes.";
    return apiMessage ?? "Não foi possível enviar sua mensagem.";
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    setInput("");
    setError(null);
    setMessages((m) => [...m, { role: "user", content: message }]);
    setLoading(true);
    let status: number | null = null;
    try {
      const res = await fetch("/api/advisor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, conversationId }),
      });
      status = res.status;
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        conversationId?: string;
        reply?: string;
        toolsUsed?: string[];
        mode?: string;
      };
      if (!res.ok || !data.reply || !data.conversationId) {
        setError(friendlyError(status, data.error));
        return;
      }
      setConversationId(data.conversationId);
      try {
        localStorage.setItem(STORAGE_KEY, data.conversationId);
      } catch {}
      setFallback(data.mode === "fallback");
      const reply = data.reply;
      setMessages((m) => [...m, { role: "assistant", content: reply, toolsUsed: data.toolsUsed }]);
    } catch {
      setError(friendlyError(null));
    } finally {
      setLoading(false);
    }
  }

  async function removeConversation(id: string) {
    try {
      const r = await fetch(`/api/advisor/conversations?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!r.ok) {
        setError("Não foi possível excluir a conversa.");
        return;
      }
    } catch {
      setError(friendlyError(null));
      return;
    }
    setConversations((c) => c.filter((x) => x.id !== id));
    if (id === conversationId) newConversation();
  }

  function newConversation() {
    setMessages([]);
    setConversationId(undefined);
    setError(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }

  // No celular o chat ocupa a tela toda acima do menu inferior, com o campo sempre à vista.
  return (
    <div
      data-testid="chat-screen"
      className="fixed inset-x-0 top-0 bottom-[65px] z-30 flex flex-col bg-slate-950 md:static md:z-auto md:h-[calc(100dvh-10rem)] max-w-2xl mx-auto w-full"
    >
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2 text-white font-semibold">
          <Sparkles className="w-5 h-5 text-indigo-400" /> Concierge
          {fallback && (
            <span className="whitespace-nowrap text-[10px] font-normal px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
              modo básico
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 whitespace-nowrap">
          <button
            type="button"
            data-testid="chat-history"
            onClick={() => {
              setShowList((v) => !v);
              void loadList();
            }}
            className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            <History className="w-3.5 h-3.5" /> Conversas
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              data-testid="chat-new"
              onClick={newConversation}
              className="text-xs text-slate-400 hover:text-white"
            >
              Nova conversa
            </button>
          )}
        </div>
      </header>

      {showList && (
        <ul data-testid="chat-conversations" className="max-h-40 overflow-y-auto border-b border-slate-800 divide-y divide-slate-800">
          {conversations.length === 0 && <li className="px-4 py-2 text-xs text-slate-500">Nenhuma conversa salva.</li>}
          {conversations.map((c) => (
            <li key={c.id} className="flex items-center gap-2 px-4 py-2 text-sm">
              <button
                type="button"
                data-testid="chat-conversation-item"
                onClick={() => {
                  void openConversation(c.id).then((ok) => {
                    if (ok) {
                      try {
                        localStorage.setItem(STORAGE_KEY, c.id);
                      } catch {}
                      setShowList(false);
                    }
                  });
                }}
                className="flex-1 min-w-0 truncate text-left text-slate-200 hover:text-white"
              >
                {c.title}
              </button>
              <button
                type="button"
                data-testid="chat-conversation-delete"
                aria-label="Excluir conversa"
                onClick={() => void removeConversation(c.id)}
                className="text-slate-500 hover:text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-3">
        {/* empurra a conversa para perto do campo, como em um app de mensagens */}
        <div className="mt-auto" />
        {messages.length === 0 && (
          <div className="text-center text-slate-400 text-sm space-y-4 pt-8">
            <p>Olá! Sou seu concierge financeiro. Pergunte sobre seu patrimônio, gastos, contas e metas.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="px-3 py-1.5 rounded-full border border-slate-700 text-slate-300 hover:bg-slate-800 text-xs"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} data-testid="chat-message" data-role={m.role} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[85%] break-words rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap",
                m.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-100"
              )}
            >
              {m.content}
            </div>
          </div>
        ))}
        {loading && (
          <div data-testid="chat-loading" className="text-xs text-slate-500 animate-pulse">
            Consultando seus dados…
          </div>
        )}
        {error && (
          <div data-testid="chat-error" role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 px-4 py-3 border-t border-slate-800"
      >
        <input
          data-testid="chat-input"
          aria-label="Mensagem"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={2000}
          placeholder="Pergunte algo…"
          className="flex-1 min-w-0 rounded-full bg-slate-900 border border-slate-700 px-4 py-2.5 text-base md:text-sm text-white outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          data-testid="chat-send"
          disabled={loading || !input.trim()}
          aria-label="Enviar"
          className="shrink-0 self-center rounded-full bg-indigo-600 p-3 text-white disabled:opacity-40"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
