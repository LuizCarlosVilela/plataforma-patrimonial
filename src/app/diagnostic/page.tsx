"use client";

import Link from "next/link";
import { useState } from "react";

const QUESTIONS = [
  "Você possui uma Reserva de Emergência separada do capital de giro da sua empresa?",
  "Você sabe exatamente quantos meses de fôlego seu patrimônio atual garante?",
  "Seus bens estão protegidos em uma estrutura jurídica segregada da empresa?",
  "Existe um plano sucessório formalizado para seus herdeiros?",
  "Você tem clareza sobre o custo anual de manutenção do seu patrimônio?",
];
const OPTIONS = ["Sim", "Não", "Parcialmente"];

export default function DiagnosticPage() {
  const [answers, setAnswers] = useState<string[]>([]);
  const step = answers.length;
  const open = QUESTIONS.filter((_, i) => answers[i] && answers[i] !== "Sim");

  return (
    <main className="max-w-xl mx-auto px-5 py-10 space-y-5">
      {step < QUESTIONS.length ? (
        <>
          <p className="text-xs text-indigo-400">
            Pergunta {step + 1} de {QUESTIONS.length}
          </p>
          <h1 className="text-xl font-bold text-white">{QUESTIONS[step]}</h1>
          <div className="grid gap-2">
            {OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setAnswers([...answers, option])}
                className="text-left px-4 py-3 rounded-xl border border-slate-700 text-slate-100 hover:bg-slate-800"
              >
                {option}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <h1 className="text-xl font-bold text-white">Diagnóstico concluído</h1>
          <p data-testid="diagnostic-summary" className="text-sm text-slate-300">
            {open.length === 0
              ? "Você respondeu “Sim” a todas as perguntas."
              : `Pontos para revisar com seu assessor: ${open.length}`}
          </p>
          <ul className="space-y-2">
            {open.map((q) => (
              <li key={q} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-sm text-slate-300">
                {q}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">Suas respostas não são salvas.</p>
          <div className="flex gap-3 text-sm">
            <button type="button" onClick={() => setAnswers([])} className="text-indigo-400 hover:underline">
              Refazer
            </button>
            <Link href="/register" className="text-indigo-400 hover:underline">
              Criar conta
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
