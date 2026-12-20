import assert from "node:assert/strict";
import { test } from "node:test";
import { moveInOrder, sortByOrder } from "./category";
import { goalSuggestion } from "./goal-templates";
import { parseHomeSections } from "./home-sections";
import { groupByInvoice } from "./invoice-lines";

test("ordem das categorias: escolhidas primeiro, mover entre irmãs", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const ids = (order: string[]) => sortByOrder(items, order).map((i) => i.id);
  assert.deepEqual(ids([]), ["a", "b", "c"]);
  assert.deepEqual(ids(["c"]), ["c", "a", "b"]);
  const order = moveInOrder(["x", "y"], ["a", "b", "c"], "c", "up");
  assert.deepEqual(order, ["x", "y", "a", "c", "b"]);
  assert.deepEqual(ids(order), ["a", "c", "b"]);
  assert.equal(moveInOrder(order, ["a", "c", "b"], "a", "up"), order);
});

test("extrato agrupa compras por cartão e fatura", () => {
  const card = { id: "k", name: "Cartão", type: "CREDIT_CARD" };
  const bank = { id: "b", name: "Banco", type: "CHECKING" };
  const tx = (id: string, account: typeof card, amount: number, extra = {}) => ({
    id, account, amount, type: "EXPENSE" as const, date: "2026-12-10", invoiceMonth: account === card ? "2027-01" : null, isIgnored: false, ...extra,
  });
  const lines = groupByInvoice([
    tx("1", card, 10.1),
    tx("2", bank, 5),
    tx("3", card, 20.2),
    tx("4", card, 0.3, { type: "INCOME" }),
    tx("5", card, 99, { isIgnored: true }),
    tx("6", card, 7, { invoiceMonth: "2027-02" }),
  ]);
  assert.deepEqual(
    lines.map((l) => (l.kind === "tx" ? l.tx.id : [l.month, l.total, l.items.length])),
    [["2027-01", 30, 4], "2", ["2027-02", 7, 1]],
  );
});

test("modelos de meta sugerem valor e prazo", () => {
  assert.equal(goalSuggestion("Personalizada", "2026-12-20"), null);
  assert.equal(goalSuggestion("Carro", "2026-12-20")?.date, "2029-12-20");
  assert.equal(goalSuggestion("Reforma", "2026-08-31")?.date, "2028-02-29");
  assert.equal(goalSuggestion("Reserva de emergência", "2026-12-20", 3210.5)?.target, 19300);
  assert.equal(goalSuggestion("Reserva de emergência", "2026-12-20")?.target, 15000);
});

test("tela inicial: blocos novos para quem já tinha escolhido", () => {
  const saved = parseHomeSections("v2.networth");
  assert.deepEqual([...saved], ["networth", "pending", "accounts"]);
  assert.ok(parseHomeSections(undefined).has("pending"));
  assert.ok(!parseHomeSections(undefined).has("favorites"));
  assert.deepEqual([...parseHomeSections("v3.networth")], ["networth"]);
  assert.equal(parseHomeSections("").size, 0);
});
