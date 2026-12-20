import { parseMoney } from "@/lib/masks";

export interface FormState {
  error?: string;
  message?: string;
}

export const fieldClass =
  "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500";

export function text(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === "string" ? v.trim() : "";
}

/** Valor em reais vindo do formulário; retorna NaN para vazio ou inválido. */
export function money(formData: FormData, name: string): number {
  return parseMoney(text(formData, name));
}

export function isValidCpf(value: string): boolean {
  const d = value.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(d[i]) * (length + 1 - i);
    return ((sum * 10) % 11) % 10 === Number(d[length]);
  };
  return check(9) && check(10);
}

/** Valida os dígitos de um CNPJ numérico ou alfanumérico (cada caractere vale ASCII − 48). */
export function isValidCnpj(value: string): boolean {
  const c = value.toUpperCase().replace(/[.\/-]/g, "");
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1{13}$/.test(c)) return false;
  const digit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += (c.charCodeAt(i) - 48) * (((length - 1 - i) % 8) + 2);
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return digit(12) === Number(c[12]) && digit(13) === Number(c[13]);
}
