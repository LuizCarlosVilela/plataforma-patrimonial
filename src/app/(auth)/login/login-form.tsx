"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Mail, Lock, Eye, EyeOff, Loader2, ChevronRight } from "lucide-react";
import { authInputClass, authLabelClass, authSubmitClass } from "@/components/auth/auth-shell";
import { login, type AuthFormState } from "@/server/actions/auth";

const initialState: AuthFormState = {};

export function LoginForm({ registered }: { registered: boolean }) {
  const [state, formAction, pending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <>
      {registered && !state.error && (
        <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-sm text-emerald-400">
          Conta criada com sucesso. Faça login para continuar.
        </div>
      )}
      {state.error && (
        <div
          data-testid="login-error"
          role="alert"
          className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-sm text-rose-400"
        >
          {state.error}
        </div>
      )}

      <form action={formAction} className="space-y-4">
        <div>
          <label htmlFor="email" className={authLabelClass}>
            E-mail corporativo
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              id="email"
              name="email"
              type="email"
              data-testid="login-email"
              className={authInputClass}
              placeholder="seu@email.com"
              required
              autoComplete="email"
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className={authLabelClass}>
            Senha
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              data-testid="login-password"
              className={`${authInputClass} pr-11`}
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-400">
            <input type="checkbox" name="remember" data-testid="login-remember" className="w-4 h-4 accent-[#b08a3e]" />
            Lembrar acesso
          </label>
          <Link href="/forgot-password" className="text-sm font-medium text-indigo-400 hover:underline">
            Esqueceu a senha?
          </Link>
        </div>

        <button type="submit" data-testid="login-submit" disabled={pending} className={authSubmitClass}>
          {pending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>Acessar plataforma</span>
              <ChevronRight size={16} />
            </>
          )}
        </button>
      </form>
    </>
  );
}
