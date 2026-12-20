import assert from "node:assert/strict";
import { test } from "node:test";
import { parseStatement } from "./bank-file";
import { toCsv } from "./csv";

test("CSV para Excel pt-BR, sem fórmulas, e que pode ser reimportado", () => {
  const csv = toCsv([
    ["Data", "Descrição", "Tipo", "Valor"],
    ["05/03/2026", '=HYPERLINK("x")', "Despesa", 1234.5],
    ["05/03/2026", "  @soma", "Receita", -0.1],
  ]);
  assert.ok(csv.startsWith('\uFEFF"Data";"Descrição"'));
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")";"Despesa";1234,50\r\n`));
  assert.ok(csv.endsWith(`"'  @soma";"Receita";-0,10`));
  assert.deepEqual(parseStatement(csv).rows.map((r) => [r.type, r.amount]), [["EXPENSE", 1234.5], ["INCOME", 0.1]]);
});
