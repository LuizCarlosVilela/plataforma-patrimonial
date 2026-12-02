import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { SocialButtons } from "@/components/auth/social-buttons";
import { OriginLogo } from "@/components/layout/origin-logo";
import { LoginForm } from "./login-form";

const LOGIN_ERRORS: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente novamente.",
  "google-password": "Este e-mail já tem senha cadastrada. Entre com e-mail e senha.",
  apple: "O login com Apple ainda não está disponível. Use o Google ou o e-mail.",
};

const STATS = [
  { value: "+R$ 2,4M", label: "Patrimônio médio dos clientes" },
  { value: "100%", label: "Blindagem jurídica ativa" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string | string[]; error?: string }>;
}) {
  const { registered, error } = await searchParams;
  const socialError = error ? LOGIN_ERRORS[error] : undefined;

  return (
    <AuthShell
      brand={
        <>
          <div className="relative">
            <OriginLogo size={40} />
          </div>
          <div className="relative max-w-md">
            <h1 className="text-4xl font-bold text-slate-100 leading-tight mb-6">
              Plataforma de diagnóstico patrimonial para investidores exigentes
            </h1>
            <p className="text-slate-400 leading-relaxed mb-8">
              Método MAPA — estrutura completa para separar patrimônio empresarial do pessoal e construir legado
              familiar duradouro.
            </p>
            <div className="grid grid-cols-2 gap-6">
              {STATS.map((s) => (
                <div key={s.label}>
                  <p className="text-2xl font-bold text-indigo-400">{s.value}</p>
                  <p className="text-xs text-slate-400 mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      }
    >
      <h2 className="text-xl font-semibold text-slate-100 mb-1">Acessar sua conta</h2>
      <p className="text-sm text-slate-400 mb-8">Entre com suas credenciais para continuar</p>

      {socialError && (
        <p role="alert" className="mb-4 text-sm text-rose-400">
          {socialError}
        </p>
      )}

      <SocialButtons divider="ou entre com e-mail" />

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <LoginForm registered={registered === "true"} />
      </div>

      <p className="mt-6 text-center text-sm text-slate-400">
        Não tem acesso?{" "}
        <Link href="/register" className="text-indigo-400 hover:underline font-medium">
          Solicitar contato
        </Link>
      </p>
    </AuthShell>
  );
}
