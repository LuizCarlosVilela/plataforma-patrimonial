const digits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

/** 000.000.000-00 (aplica conforme o usuário digita). */
export function maskCpf(value: string): string {
  return digits(value, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

/** (00) 0000-0000 ou (00) 00000-0000. */
export function maskPhone(value: string): string {
  const d = digits(value, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  const area = `(${d.slice(0, 2)}) `;
  const rest = d.slice(2);
  const split = d.length === 11 ? 5 : 4;
  return rest.length <= split ? area + rest : `${area}${rest.slice(0, split)}-${rest.slice(split)}`;
}
