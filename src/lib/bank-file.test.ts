import assert from "node:assert/strict";
import { test } from "node:test";
import { csvRecords, decodeStatement, parseCents, parseDate, parseStatement } from "./bank-file";

test("valores e datas", () => {
  const cents = ["R$ -1.234,56", "1,234.56", "(12,00)", "12,00 D", "1.234", "-0,5", "50,00-", "abc", "1e5", ""].map((v) => parseCents(v));
  assert.deepEqual(cents, [-123456, 123456, -1200, -1200, 123400, -50, -5000, null, null, null]);
  assert.deepEqual(["05/03/2026", "2026-03-05", "5/3/26", "31/02/2026"].map(parseDate), ["2026-03-05", "2026-03-05", "2026-03-05", null]);
});

test("OFX em SGML, com FITID repetido e linha inválida", () => {
  const trn = (amount: string, fitid: string, memo: string) =>
    `<STMTTRN>\n<TRNTYPE>OTHER\n<DTPOSTED>20260305120000[-3:BRT]\n<TRNAMT>${amount}\n<FITID>${fitid}\n<MEMO>${memo}\n</STMTTRN>\n`;
  const text = `OFXHEADER:100\n<OFX><BANKTRANLIST>\n${trn("-10.50", "a1", "Pão &amp; café")}${trn("-10.50", "a1", "Pão")}${trn("200,00", "a2", "Pix")}${trn("x", "a3", "?")}</BANKTRANLIST></OFX>`;
  const { format, rows, invalid } = parseStatement(text);
  assert.deepEqual([format, rows.length, invalid], ["OFX", 3, 1]);
  assert.deepEqual([rows[0].description, rows[0].type, rows[0].amount, rows[2].type], ["Pão & café", "EXPENSE", 10.5, "INCOME"]);
  assert.equal(new Set(rows.map((r) => r.key)).size, 3);
});

test("CSV com preâmbulo, aspas, Windows-1252 e inversão de sinal", () => {
  const text = 'Extrato\nConta;123\nData;Histórico;Valor\n05/03/2026;"Mercado; ""Bom""";-1.000,10\n05/03/2026;Saldo do dia;5,00\n';
  const bytes = Uint8Array.from([...text].map((c) => c.charCodeAt(0)));
  const { rows } = parseStatement(decodeStatement(bytes));
  assert.deepEqual([rows.length, rows[0].description, rows[0].amount, rows[0].type], [1, 'Mercado; "Bom"', 1000.1, "EXPENSE"]);

  const card = "date,title,amount\n2026-03-05,Uber,23.90\n2026-03-05,Uber,23.90\n";
  const inverted = parseStatement(card, { invert: true }).rows;
  assert.deepEqual(inverted.map((r) => r.type), ["EXPENSE", "EXPENSE"]);
  assert.deepEqual(inverted.map((r) => r.key), parseStatement(card).rows.map((r) => r.key));
  assert.notEqual(inverted[0].key, inverted[1].key);
});

test("CSV exportado pela plataforma volta com o mesmo sentido", () => {
  const text = '"Data";"Descrição";"Tipo";"Valor"\r\n"05/03/2026";"\'=1+1";"Despesa";"10,00"\r\n"05/03/2026";"TED";"Transferência";"5,00"\r\n';
  const { rows } = parseStatement(text);
  assert.deepEqual([rows.length, rows[0].description, rows[0].type], [1, "=1+1", "EXPENSE"]);
});

test("recusa arquivo que não é extrato ou grande demais", () => {
  assert.throws(() => parseStatement("nome;idade\nx;1"), /colunas/);
  assert.throws(() => parseStatement("PK\u0003\u0004\u0000"), /texto/);
  assert.throws(() => parseStatement(`Data;Valor\n${"01/01/2026;1\n".repeat(1001)}`), /mais de 1000/);
});

test("valores com mais de duas casas não viram milhar", () => {
  assert.equal(parseCents("-45.9000", true), -4590);
  assert.equal(parseCents("-10.000", true), -1000);
  assert.equal(parseCents("-1234.5000"), -123450);
  assert.equal(parseCents("1234.567"), 123457);
  assert.equal(parseCents("1.234"), 123400);
  assert.equal(parseCents("1.234.567"), 123456700);
  assert.equal(parseCents("1.234,5000"), 123450);
});

test("aspas sem fechamento são recusadas", () => {
  assert.throws(() => csvRecords('a;b\n1;"aberta\n2;c', ";"), /aspas/);
});
