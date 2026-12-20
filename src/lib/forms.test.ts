import assert from "node:assert/strict";
import { test } from "node:test";
import { invoiceChoice } from "./invoice";
import { newPasswordSchema } from "./password";
import { upcomingDates } from "./recurrence";

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (dates: Date[]) => dates.map((d) => d.toISOString().slice(0, 10));

test("previsto começa no cursor da regra e respeita o fim do mês", () => {
  assert.deepEqual(iso(upcomingDates(utc("2027-01-31"), 31, { lt: utc("2027-04-01") })), ["2027-01-31", "2027-02-28", "2027-03-31"]);
  assert.deepEqual(iso(upcomingDates(utc("2027-01-31"), 31, { gte: utc("2027-03-01"), lt: utc("2027-04-01") })), ["2027-03-31"]);
  assert.deepEqual(upcomingDates(utc("2027-05-01"), 1, { lt: utc("2027-05-01") }), []);
});

test("fatura recalcula ao mudar data ou cartão, salvo escolha do usuário", () => {
  assert.deepEqual(invoiceChoice(null, "2027-01", false, true), { value: "2027-01", send: undefined });
  assert.deepEqual(invoiceChoice(null, "2027-01", true, true), { value: "", send: undefined });
  assert.deepEqual(invoiceChoice("2027-03", "2027-01", true, true), { value: "2027-03", send: "2027-03" });
  assert.deepEqual(invoiceChoice("", "2027-01", false, true), { value: "", send: null });
  assert.deepEqual(invoiceChoice(null, "2027-01", false, false), { value: "2027-01", send: "2027-01" });
  assert.deepEqual(invoiceChoice(null, "2027-01", true, false), { value: "", send: undefined });
});

test("senha só com espaços é recusada", () => {
  assert.equal(newPasswordSchema.safeParse("        ").success, false);
  assert.equal(newPasswordSchema.safeParse("abc 1234").success, true);
});
