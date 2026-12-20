/**
 * CSV para o Excel em português: separador ";", vírgula decimal e BOM para os acentos.
 * Texto que começaria uma fórmula ganha um apóstrofo; números não.
 */
function cell(value: string | number): string {
  if (typeof value === "number") return value.toFixed(2).replace(".", ",");
  const safe = /^([\t\r\n]|\s*[=+\-@＝＋－＠])/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: (string | number)[][]): string {
  return `\uFEFF${rows.map((r) => r.map(cell).join(";")).join("\r\n")}`;
}
