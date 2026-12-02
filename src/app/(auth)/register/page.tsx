"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, TrendingUp, User } from "lucide-react";
import { register, type AuthFormState } from "@/server/actions/auth";
import { AuthShell, authInputClass, authLabelClass, authSubmitClass } from "@/components/auth/auth-shell";
import { SocialButtons } from "@/components/auth/social-buttons";
import { OriginLogo } from "@/components/layout/origin-logo";

const initialState: AuthFormState = {};

const BENEFITS = [
  { icon: ShieldCheck, title: "Blindagem Jurídica", desc: "Proteção patrimonial estruturada" },
  { icon: TrendingUp, title: "Visão Financeira Clara", desc: "Controle total dos seus números" },
  { icon: Building2, title: "Separação Empresa × Pessoal", desc: "Estrutura societária adequada" },
];

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(register, initialState);
  const [showPassword, setShowPassword] = useState(false);
  // Controlados para não se perderem quando a action devolve um erro.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const passwordType = showPassword ? "text" : "password";

  return (
    <AuthShell
      brand={
        <>
          <div className="relative">
            <OriginLogo size={40} subtitle="Gestão Patrimonial" />
            <h1 className="text-3xl font-bold text-slate-100 leading-tight mt-12 mb-4">
              Crie sua conta e faça o diagnóstico patrimonial
            </h1>
            <p className="text-slate-400 leading-relaxed">
              Cadastre-se gratuitamente e tenha acesso ao método MAPA para diagnosticar e transformar sua gestão
              patrimonial.
            </p>
          </div>
          <div className="relative space-y-4">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-center gap-4 p-4 rounded-xl border border-slate-800">
                <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-indigo-600/15">
                  <Icon size={16} className="text-indigo-400" />
                </span>
                <span>
                  <span className="block font-medium text-slate-100 text-sm">{title}</span>
                  <span className="block text-xs text-slate-400 mt-0.5">{desc}</span>
                </span>
              </div>
            ))}
          </div>
        </>
      }
    >
      <h2 className="text-xl font-semibold text-slate-100 mb-1">Criar conta</h2>
      <p className="text-sm text-slate-400 mb-8">Preencha os dados abaixo para iniciar</p>

      <SocialButtons divider="ou cadastre-se manualmente" />

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        {state.error && (
          <div
            data-testid="register-error"
            role="alert"
            className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-sm text-rose-400"
          >
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <div>
            <label htmlFor="name" className={authLabelClass}>Nome completo</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input id="name" name="name" type="text" data-testid="register-name" className={authInputClass}
                placeholder="João da Silva" required autoComplete="name"
                value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>

          <div>
            <label htmlFor="email" className={authLabelClass}>E-mail corporativo</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input id="email" name="email" type="email" data-testid="register-email" className={authInputClass}
                placeholder="seu@email.com" required autoComplete="email"
                value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div>
            <label htmlFor="password" className={authLabelClass}>Senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input id="password" name="password" type={passwordType} data-testid="register-password"
                className={`${authInputClass} pr-11`} placeholder="Mínimo 8 caracteres" required minLength={8}
                autoComplete="new-password" />
              <button type="button" onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirmPassword" className={authLabelClass}>Confirmar senha</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input id="confirmPassword" name="confirmPassword" type={passwordType} data-testid="register-confirm"
                className={authInputClass} placeholder="Repita a senha" required autoComplete="new-password" />
            </div>
          </div>

          <button type="submit" data-testid="register-submit" disabled={pending} className={authSubmitClass}>
            {pending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>Criar conta</span>
                <ChevronRight size={16} />
              </>
            )}
          </button>
        </form>

        <p className="text-xs text-slate-400 text-center mt-4 leading-relaxed">
          Ao criar sua conta, você concorda com nossos{" "}
          <Link href="/terms" className="font-medium text-indigo-400 hover:underline">Termos de Uso</Link> e{" "}
          <Link href="/privacy" className="font-medium text-indigo-400 hover:underline">Política de Privacidade</Link>
        </p>
      </div>

      <p className="mt-6 text-center text-sm text-slate-400">
        Já tem conta?{" "}
        <Link href="/login" className="text-indigo-400 hover:underline font-medium">Fazer login</Link>
      </p>
    </AuthShell>
  );
}
