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

/** Aceita "1234,56" e "1234.56"; retorna NaN para vazio ou inválido. */
export function money(formData: FormData, name: string): number {
  const raw = text(formData, name).replace(",", ".");
  return raw ? Number(raw) : Number.NaN;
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
