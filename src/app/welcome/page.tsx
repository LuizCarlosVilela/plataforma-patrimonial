import Link from "next/link";
import { OriginLogo } from "@/components/layout/origin-logo";

const QUESTIONS = [
  ["Quais dos seus ativos estão parados, e quanto isso custa por ano?", "Você já calculou quanto dinheiro parado renderia?"],
  ["O que separa você de uma renda que não depende de você trabalhar?", "Seu CNPJ paga suas contas, e seu nome também deveria."],
  ["Sua empresa é seu único ativo?", "Se algo acontecer com ela, acontece com tudo. Até sua aposentadoria."],
  ["Você consegue parar?", "Não tira duas semanas de férias sem o telefone tocar? É o gargalo da sua rotina."],
];

const PILLARS = [
  ["01", "Gestão Estratégica", "Organize antes de multiplicar. Domine o fluxo de caixa da empresa e o seu."],
  ["02", "Alavancagem Inteligente", "Crescer mais rápido, com método. Use recursos que já estão ao seu alcance."],
  ["03", "Liberdade Real", "Renda passiva e reserva de valor. O patrimônio vira renda sem depender de você."],
];

const primary = "inline-block px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium";

export default function WelcomePage() {
  return (
    <main className="max-w-3xl mx-auto px-5 py-8 space-y-14">
      <header className="flex items-center justify-between">
        <OriginLogo />
        <Link href="/login" className="text-sm text-indigo-400 hover:underline">
          Já tenho conta
        </Link>
      </header>

      <section className="text-center space-y-5">
        <h1 className="text-3xl md:text-4xl font-bold text-white">
          Você já faturou milhões, mas <span className="text-indigo-400">quanto disso virou patrimônio?</span>
        </h1>
        <p className="text-slate-400">
          Muitos empresários faturam alto por anos e descobrem tarde que o patrimônio pessoal não acompanhou.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/diagnostic" className={primary}>
            Fazer o diagnóstico
          </Link>
          <Link href="/register" className="inline-block px-6 py-3 rounded-xl border border-slate-700 text-sm text-slate-100">
            Criar conta
          </Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {QUESTIONS.map(([question, detail]) => (
          <div key={question} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
            <h2 className="font-semibold text-slate-100 text-sm mb-1">{question}</h2>
            <p className="text-sm text-slate-400">{detail}</p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Método MAPA</h2>
        {PILLARS.map(([number, title, detail]) => (
          <div key={number} className="flex gap-4 bg-slate-900/70 border border-slate-800 rounded-xl p-4">
            <span className="text-indigo-400 font-bold">{number}</span>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm">{title}</h3>
              <p className="text-sm text-slate-400">{detail}</p>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
