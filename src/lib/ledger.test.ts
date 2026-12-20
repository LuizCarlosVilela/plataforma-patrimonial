import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetProgress, byCategory, type BudgetTx } from "./aggregate";
import { netDeltas, predictedBalance, type LedgerRow } from "./balance";
import { summarizeInvoice, summarizeInvoices } from "./invoice";

const d = (value: string) => new Date(`${value}T00:00:00Z`);
const row = (over: Partial<LedgerRow> = {}): LedgerRow => ({
  accountId: "a",
  accountType: "CHECKING",
  transferAccountId: null,
  type: "EXPENSE",
  amount: 100,
  isPaid: true,
  ...over,
});
const deltas = (before: LedgerRow[], after: LedgerRow[]) => Object.fromEntries(netDeltas(before, after));

test("saldo ao criar, editar, pagar e excluir", () => {
  assert.deepEqual(deltas([], [row()]), { a: -100 });
  assert.deepEqual(deltas([], [row({ isPaid: false })]), {});
  assert.deepEqual(deltas([row({ isPaid: false })], [row()]), { a: -100 });
  assert.deepEqual(deltas([row()], [row({ amount: 100.1 })]), { a: -0.1 });
  assert.deepEqual(deltas([row()], [row({ accountId: "b" })]), { a: 100, b: -100 });
  assert.deepEqual(deltas([row()], [row({ type: "INCOME" })]), { a: 200 });
  assert.deepEqual(deltas([row()], []), { a: 100 });
  // Cartão consome o limite mesmo pendente.
  assert.deepEqual(deltas([], [row({ accountType: "CREDIT_CARD", isPaid: false })]), { a: 100 });
});

test("transferência move as duas contas só quando paga e com destino", () => {
  const transfer = row({ type: "TRANSFER", transferAccountId: "b" });
  assert.deepEqual(deltas([], [transfer]), { a: -100, b: 100 });
  assert.deepEqual(deltas([transfer], [{ ...transfer, isPaid: false }]), { a: 100, b: -100 });
  assert.deepEqual(deltas([], [row({ type: "TRANSFER" })]), {});
  const pending = { type: "TRANSFER" as const, amount: 30, isPaid: false };
  assert.equal(predictedBalance("CHECKING", 100, [{ ...pending, transfer: "OUT" }]), 70);
  assert.equal(predictedBalance("CHECKING", 100, [{ ...pending, transfer: "IN" }]), 130);
});

test("totais da fatura, inclusive lançamentos antigos sem mês gravado", () => {
  const card = { closingDay: 10, dueDay: 17 };
  const txs = [
    { type: "EXPENSE" as const, amount: 0.1, date: d("2026-03-01"), invoiceMonth: null },
    { type: "EXPENSE" as const, amount: 0.2, date: d("2026-03-01"), invoiceMonth: "2026-03" },
    { type: "INCOME" as const, amount: 0.05, date: d("2026-03-02"), invoiceMonth: "2026-03" },
    { type: "EXPENSE" as const, amount: 50, date: d("2026-03-11"), invoiceMonth: null },
  ];
  const march = summarizeInvoice("2026-03", card, txs, [{ month: "2026-03", amount: 0.2 }], d("2026-03-12"));
  assert.deepEqual([march.total, march.paid, march.remaining, march.status], [0.25, 0.2, 0.05, "CLOSED"]);
  assert.deepEqual(summarizeInvoices(card, txs, [], d("2026-03-12")).map((i) => i.month), ["2026-03", "2026-04"]);
});

const tx = (over: Partial<BudgetTx> = {}): BudgetTx => ({
  type: "EXPENSE",
  amount: 10,
  date: d("2026-03-01"),
  accountType: "CHECKING",
  categoryId: "food",
  rootCategoryId: "food",
  rootCategoryName: "Alimentação",
  isPaid: true,
  ...over,
});

test("orçamento não conta o mesmo gasto duas vezes", () => {
  const budgets = [
    { categoryId: "food", parentId: null, amount: 100 },
    { categoryId: "delivery", parentId: "food", amount: 40 },
  ];
  const txs = [
    tx({ amount: 30 }),
    tx({ amount: 25, categoryId: "delivery", isPaid: false }),
    tx({ amount: 999, isIgnored: true }),
    tx({ amount: 999, type: "INCOME" }),
    tx({ amount: 999, categoryId: "car", rootCategoryId: "car" }),
  ];
  const { items, overall } = budgetProgress(budgets, txs);
  assert.deepEqual([items[0].paid, items[0].pending, items[0].remaining], [30, 25, 45]);
  assert.deepEqual([items[1].total, items[1].percentPlanned], [25, 63]);
  assert.deepEqual([overall.amount, overall.total], [100, 55]);
});

test("gastos por categoria sem ignorados, transferências e estornos de cartão", () => {
  const result = byCategory(
    [
      tx({ amount: 30 }),
      tx({ amount: 10, categoryId: null, rootCategoryId: null }),
      tx({ amount: 5, isIgnored: true }),
      tx({ amount: 5, type: "TRANSFER" }),
      tx({ amount: 5, type: "INCOME", accountType: "CREDIT_CARD" }),
    ],
    "expense",
    (t) => ({ id: t.rootCategoryId, name: t.rootCategoryName ?? "", color: null, icon: null }),
  );
  assert.deepEqual(result.map((r) => [r.id, r.total, r.percent]), [["food", 30, 75], [null, 10, 25]]);
});
