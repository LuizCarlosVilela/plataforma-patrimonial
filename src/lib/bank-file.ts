/**
 * Leitura de extratos OFX e CSV. Só texto para dados: nada de banco aqui.
 * `amount` é sempre positivo; o sentido está em `type`.
 */
export const MAX_FILE_BYTES = 800 * 1024; // abaixo do limite de 1 MB das server actions
export const MAX_ROWS = 1000;

export interface StatementRow {
  /** Identifica o lançamento dentro da conta, para não importar duas vezes. */
  key: string;
  date: string; // YYYY-MM-DD
  description: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
}

export interface Statement {
  format: "OFX" | "CSV";
  rows: StatementRow[];
  /** Linhas que não deu para ler. */
  invalid: number;
}

export class StatementError extends Error {}

/** UTF-8; se não for, Windows-1252 (padrão dos bancos brasileiros e do Excel). */
export function decodeStatement(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

interface Draft {
  id?: string;
  date: string;
  description: string;
  cents: number;
}

export function parseStatement(text: string, { invert = false } = {}): Statement {
  if (text.includes("\u0000")) throw new StatementError("O arquivo não é um extrato em texto (OFX ou CSV)");
  const ofx = /<OFX>|OFXHEADER/i.test(text.slice(0, 2000));
  const { drafts, invalid } = ofx ? readOfx(text) : readCsv(text);
  if (drafts.length > MAX_ROWS) throw new StatementError(`O arquivo tem mais de ${MAX_ROWS} lançamentos; divida em períodos menores`);
  if (!drafts.length) throw new StatementError("Nenhum lançamento encontrado no arquivo");

  // Lançamentos iguais no mesmo arquivo (dois cafés no mesmo dia) ganham um contador.
  const seen = new Map<string, number>();
  const rows = drafts.map(({ id, date, description, cents }): StatementRow => {
    // A chave usa o valor do arquivo (antes de inverter): mudar a opção não duplica.
    const base = id ? `id:${id}|${date}|${cents}` : `row:${date}|${cents}|${fold(description)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const signed = invert ? -cents : cents;
    return {
      key: n > 1 ? `${base}#${n}` : base,
      date,
      description,
      type: signed < 0 ? "EXPENSE" : "INCOME",
      amount: Math.abs(signed) / 100,
    };
  });
  return { format: ofx ? "OFX" : "CSV", rows, invalid };
}

const fold = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const clip = (value: string) => value.replace(/\s+/g, " ").trim().slice(0, 255);

function validDay(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const iso = date.toISOString().slice(0, 10);
  const same = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return same && year >= 2000 && year <= 2099 ? iso : null;
}

export function parseDate(value: string): string | null {
  const v = value.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/.exec(v);
  if (m) return validDay(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?: .*)?$/.exec(v);
  if (m) return validDay(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  return null;
}

/** Centavos com sinal; aceita "R$ -1.234,56", "1,234.56", "(12,00)", "12,00 D". null se não for número. */
export function parseCents(value: string, dotOrCommaIsDecimal = false): number | null {
  let v = value.replace(/R\$|\s/gi, "").replace(/\u2212/g, "-");
  let sign = 1;
  if (/^\(.*\)$/.test(v)) [sign, v] = [-1, v.slice(1, -1)];
  const suffix = /[CD]$/i.exec(v)?.[0].toUpperCase();
  if (suffix) v = v.slice(0, -1);
  if (v.startsWith("-") || v.endsWith("-")) sign = -1;
  v = v.replace(/^[+-]|-$/g, "");
  if (suffix === "D") sign = -1;
  if (!/^(\d[\d.,]*|[.,]\d+)$/.test(v)) return null;
  // O último separador é o decimal, salvo quando agrupa milhar: três dígitos depois dele e um
  // começo como "1." ou "1.234." (no OFX não há milhar).
  const last = /[.,](\d*)$/.exec(v);
  const thousands =
    !dotOrCommaIsDecimal &&
    last?.[1].length === 3 &&
    (/^[1-9]\d{0,2}$/.test(v.slice(0, last.index)) || v.slice(0, last.index).includes(v[last.index]));
  const decimal = last && !thousands ? last : null;
  const whole = (decimal ? v.slice(0, decimal.index) : v).replace(/[.,]/g, "");
  const cents = Number(whole || "0") * 100 + Math.round(Number(`0.${decimal?.[1] || "0"}`) * 100);
  return Number.isSafeInteger(cents) && cents <= 999_999_999_999_00 ? sign * cents : null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function readOfx(text: string) {
  const drafts: Draft[] = [];
  let invalid = 0;
  // OFX 1.x é SGML (tags sem fechamento) e o 2.x é XML: cada lançamento começa em <STMTTRN>.
  for (const part of text.split(/<STMTTRN>/i).slice(1)) {
    const block = part.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
    const tag = (name: string) =>
      (new RegExp(`<${name}>([^<\\r\\n]*)`, "i").exec(block)?.[1] ?? "")
        .replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => ENTITIES[e])
        .trim();
    const posted = /^(\d{4})(\d{2})(\d{2})/.exec(tag("DTPOSTED"));
    const date = posted && validDay(+posted[1], +posted[2], +posted[3]);
    const cents = parseCents(tag("TRNAMT"), true);
    if (!date || cents === null) invalid += 1;
    else if (cents !== 0) {
      drafts.push({
        id: tag("FITID").slice(0, 100) || undefined,
        date,
        cents,
        description: clip(tag("MEMO") || tag("NAME") || "Lançamento importado"),
      });
    }
  }
  return { drafts, invalid };
}

/** Linhas do CSV, com aspas (inclusive quebra de linha dentro delas). */
export function csvRecords(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delimiter) {
      record.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else field += c;
  }
  // aspas sem fechamento engoliriam as linhas seguintes sem avisar
  if (quoted) throw new StatementError("O CSV tem aspas sem fechamento. Corrija o arquivo e envie de novo");
  if (field !== "" || record.length) records.push([...record, field]);
  return records.filter((r) => r.some((f) => f.trim() !== ""));
}

const COLUMNS = {
  date: ["data", "date", "data lancamento", "data do lancamento", "data da compra", "data mov.", "data movimento"],
  description: ["descricao", "historico", "title", "description", "lancamento", "estabelecimento", "memo", "titulo"],
  amount: ["valor", "amount", "valor (r$)", "valor r$", "quantia"],
  credit: ["credito", "credito (r$)", "entrada", "entradas"],
  debit: ["debito", "debito (r$)", "saida", "saidas"],
  type: ["tipo", "type"],
};

function readCsv(text: string) {
  const clean = text.replace(/^\uFEFF/, "");
  // O cabeçalho pode vir depois de linhas de apresentação do banco.
  for (const delimiter of [";", ",", "\t"]) {
    const records = csvRecords(clean, delimiter);
    for (let h = 0; h < Math.min(records.length, 20); h += 1) {
      const names = records[h].map(fold);
      const find = (key: keyof typeof COLUMNS) => names.findIndex((n) => COLUMNS[key].includes(n));
      const col = {
        date: find("date"),
        description: find("description"),
        amount: find("amount"),
        credit: find("credit"),
        debit: find("debit"),
        type: find("type"),
      };
      if (col.date < 0 || (col.amount < 0 && col.credit < 0 && col.debit < 0)) continue;
      return csvRows(records.slice(h + 1), col);
    }
  }
  throw new StatementError("Não encontrei as colunas de data e valor. O CSV precisa de cabeçalho (ex.: Data;Descrição;Valor)");
}

function csvRows(records: string[][], col: Record<keyof typeof COLUMNS, number>) {
  const drafts: Draft[] = [];
  let invalid = 0;
  for (const record of records) {
    const get = (i: number) => (i < 0 ? "" : (record[i] ?? "").trim());
    // Apóstrofo colocado pela exportação contra fórmulas.
    const description = clip(get(col.description).replace(/^'(?=\s*[=+\-@])/, "")) || "Lançamento importado";
    const date = parseDate(get(col.date));
    let cents: number | null = null;
    if (col.amount >= 0) cents = parseCents(get(col.amount));
    else {
      const credit = parseCents(get(col.credit));
      const debit = parseCents(get(col.debit));
      if (credit) cents = Math.abs(credit);
      else if (debit) cents = -Math.abs(debit);
    }
    const type = fold(get(col.type));
    if (type === "transferencia") continue; // não dá para saber a outra conta
    if (cents !== null && ["despesa", "debito", "d", "saida"].includes(type)) cents = -Math.abs(cents);
    if (cents !== null && ["receita", "credito", "c", "entrada"].includes(type)) cents = Math.abs(cents);
    if (!date || cents === null) invalid += 1;
    // Linhas de saldo não são lançamentos.
    else if (cents !== 0 && !/^saldo( |$)/.test(fold(description))) drafts.push({ date, description, cents });
  }
  return { drafts, invalid };
}
