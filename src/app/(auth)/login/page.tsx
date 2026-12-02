import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LoginForm } from "./login-form";

const GOOGLE_ERRORS: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente novamente.",
  "google-password": "Este e-mail já tem senha cadastrada. Entre com e-mail e senha.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string | string[]; error?: string }>;
}) {
  const { registered, error } = await searchParams;
  const googleError = error ? GOOGLE_ERRORS[error] : undefined;

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-600 mb-4">
            <ShieldCheck className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">Origin</h1>
          <p className="text-slate-400 text-sm mt-1">Gestão Patrimonial</p>
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-6 text-center">Entrar na sua conta</h2>

          {googleError && (
            <p role="alert" className="mb-4 text-sm text-rose-400">
              {googleError}
            </p>
          )}

          <LoginForm registered={registered === "true"} />

          {process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && (
            <a
              href="/api/auth/google"
              data-testid="google-login"
              className="mt-3 block text-center py-3 rounded-xl border border-slate-700 text-sm font-medium text-slate-100 hover:bg-slate-800"
            >
              Entrar com Google
            </a>
          )}

          <p className="mt-6 text-center text-sm text-slate-400">
            Não tem conta?{" "}
            <Link href="/register" className="text-indigo-400 hover:underline font-medium">
              Cadastre-se
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
