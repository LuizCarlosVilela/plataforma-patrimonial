import assert from "node:assert/strict";
import { test } from "node:test";
import { findDuplicateCategory } from "./category";
import { queryPeriod } from "./finance";

test("nome de categoria repetido no mesmo tipo, sem diferenciar maiúsculas", () => {
  const list = [{ id: "1", name: "Alimentação", kind: "EXPENSE" as const }];
  assert.equal(findDuplicateCategory(list, { name: " alimentação ", kind: "EXPENSE" })?.id, "1");
  assert.equal(findDuplicateCategory(list, { name: "ALIMENTAÇÃO", kind: null })?.id, "1");
  assert.equal(findDuplicateCategory(list, { name: "Alimentação", kind: "INCOME" }), undefined);
  assert.equal(findDuplicateCategory(list, { id: "1", name: "Alimentação", kind: "EXPENSE" }), undefined);
});

test("consulta sem data final cobre o mês inteiro", () => {
  const now = new Date("2026-12-05T00:00:00Z");
  const day = (d: Date) => d.toISOString().slice(0, 10);
  assert.deepEqual(Object.values(queryPeriod(undefined, undefined, now)).map(day), ["2026-12-01", "2026-12-31"]);
  assert.deepEqual(Object.values(queryPeriod("2027-02-01", undefined, now)).map(day), ["2027-02-01", "2027-02-28"]);
  assert.deepEqual(Object.values(queryPeriod("2026-01-01", "2026-01-31", now)).map(day), ["2026-01-01", "2026-01-31"]);
});
