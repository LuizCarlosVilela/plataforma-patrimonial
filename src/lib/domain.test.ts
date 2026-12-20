import assert from "node:assert/strict";
import { test } from "node:test";
import { appliedDelta, predictedBalance } from "./balance";
import { installmentDates, splitInstallments } from "./installments";
import { invoiceDates, invoiceMonthFor, invoiceStatus } from "./invoice";

const d = (value: string) => new Date(`${value}T00:00:00Z`);
const iso = (value: Date) => value.toISOString().slice(0, 10);

test("fatura pelo fechamento e vencimento", () => {
  assert.equal(invoiceMonthFor(d("2026-03-09"), 10, 17), "2026-03");
  assert.equal(invoiceMonthFor(d("2026-03-10"), 10, 17), "2026-04");
  // Vencimento no mês seguinte ao fechamento, virando o ano.
  assert.equal(invoiceMonthFor(d("2026-12-24"), 25, 5), "2027-01");
  assert.equal(invoiceMonthFor(d("2026-12-25"), 25, 5), "2027-02");
  // Fechamento 31 em fevereiro.
  assert.equal(invoiceMonthFor(d("2026-02-27"), 31, 10), "2026-03");
  assert.equal(invoiceMonthFor(d("2026-02-28"), 31, 10), "2026-04");
  assert.equal(invoiceMonthFor(d("2026-02-28"), null, null), "2026-02");
});

test("período da fatura concorda com invoiceMonthFor", () => {
  for (const [closing, due] of [[1, 8], [10, 17], [25, 5], [31, 10], [15, 15], [null, 10]] as const) {
    for (let day = d("2026-01-01"); day < d("2028-03-01"); day = new Date(day.getTime() + 86_400_000)) {
      const { period } = invoiceDates(invoiceMonthFor(day, closing, due), closing, due);
      assert.ok(day >= period.gte && day < period.lt, `${iso(day)} ${closing}/${due}`);
    }
  }
});

test("situação da fatura", () => {
  const dates = invoiceDates("2026-03", 10, 17);
  assert.equal(invoiceStatus(dates, 100, 0, d("2026-03-09")), "OPEN");
  assert.equal(invoiceStatus(dates, 100, 0, d("2026-03-17")), "CLOSED");
  assert.equal(invoiceStatus(dates, 100, 40, d("2026-03-18")), "OVERDUE");
  assert.equal(invoiceStatus(dates, 100, 100, d("2026-03-18")), "PAID");
  assert.equal(invoiceStatus(dates, 0, 0, d("2026-03-18")), "CLOSED");
});

test("parcelas sem perder centavos", () => {
  assert.deepEqual(splitInstallments(100, 3), [33.34, 33.33, 33.33]);
  const parts = splitInstallments(1234.57, 12);
  assert.equal(parts.reduce((sum, v) => sum + Math.round(v * 100), 0), 123457);
  assert.throws(() => splitInstallments(0.02, 3), RangeError);
  assert.throws(() => splitInstallments(10, 0), RangeError);
  assert.deepEqual(installmentDates(d("2026-01-31"), 3).map(iso), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  assert.deepEqual(installmentDates(d("2026-12-28"), 2, "WEEKLY").map(iso), ["2026-12-28", "2027-01-04"]);
  assert.deepEqual(installmentDates(d("2028-02-29"), 2, "YEARLY").map(iso), ["2028-02-29", "2029-02-28"]);
});

test("saldo atual e previsto", () => {
  assert.equal(appliedDelta("CHECKING", "EXPENSE", 50, false), 0);
  assert.equal(appliedDelta("CHECKING", "EXPENSE", 50, true), -50);
  assert.equal(appliedDelta("CREDIT_CARD", "EXPENSE", 50, false), 50);
  const txs = [
    { type: "EXPENSE" as const, amount: 0.1, isPaid: false },
    { type: "INCOME" as const, amount: 0.3, isPaid: false },
    { type: "EXPENSE" as const, amount: 999, isPaid: true },
  ];
  assert.equal(predictedBalance("CHECKING", 100, txs), 100.2);
  assert.equal(predictedBalance("CREDIT_CARD", 100, txs), 100);
});
