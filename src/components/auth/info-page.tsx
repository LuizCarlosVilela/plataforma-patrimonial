import Link from "next/link";
import { OriginLogo } from "@/components/layout/origin-logo";

export function InfoPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <OriginLogo />
        <h1 className="text-xl font-semibold text-slate-100">{title}</h1>
        <p className="text-sm text-slate-400 leading-relaxed">{children}</p>
        <Link href="/login" className="inline-block text-sm font-medium text-indigo-400 hover:underline">
          Voltar ao login
        </Link>
      </div>
    </main>
  );
}
