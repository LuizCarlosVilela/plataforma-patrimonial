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

/** Reais com milhar: "1234567,5" → "1.234.567,5". Os centavos só entram depois da vírgula. */
export function maskMoney(value: string, allowNegative = false): string {
  const negative = allowNegative && value.trim().startsWith("-");
  const [integer, ...rest] = value.replace(/[^\d,]/g, "").split(",");
  const whole = integer.replace(/^0+(?=\d)/, "").slice(0, 12).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cents = rest.length ? `,${rest.join("").slice(0, 2)}` : "";
  return (negative ? "-" : "") + (whole || (cents ? "0" : "")) + cents;
}

/** Número → "1.234,56". */
export function formatMoney(value: number): string {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Aceita "1.234,56", "1234,56", "1.234" e "1234.56"; retorna NaN para vazio ou inválido. */
export function parseMoney(value: string): number {
  let raw = value.replace(/R\$|\s/g, "");
  if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, "");
  return raw ? Number(raw) : Number.NaN;
}

/** CNPJ, inclusive o alfanumérico: AA.AAA.AAA/AAAA-00. */
export function maskCnpj(value: string): string {
  const raw = value.toUpperCase().replace(/[^0-9A-Z]/g, "");
  const clean = (raw.slice(0, 12) + raw.slice(12).replace(/\D/g, "")).slice(0, 14);
  return clean
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/\.(\w{3})(\w)/, ".$1/$2")
    .replace(/(\/\w{4})(\w)/, "$1-$2");
}
