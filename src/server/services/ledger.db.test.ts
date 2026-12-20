// Fluxos de dinheiro contra um Postgres descartável com o schema aplicado:
// DATABASE_URL=postgresql://...@127.0.0.1:55432/origin npm run test:db
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getPrisma } from "@/lib/prisma";
import { today } from "@/lib/finance";
import { applyDueRecurring } from "@/server/recurring";
import { getCardsOverview, getInvoice, getInvoiceHistory } from "@/server/queries/invoices";
import { getCalendar, getHomeSummary, getMonthSummary, getPerformance, getTags } from "@/server/queries/home";
import { getTransactions } from "@/server/queries/transactions";
import { payCardInvoice, undoCardPayment } from "./invoices";
import { createTransactions, editTransaction, removeMany, removeTransactions, setPaid } from "./transactions";

const host = new URL(process.env.DATABASE_URL ?? "postgresql://invalid").hostname;
if (host !== "127.0.0.1" && host !== "localhost") throw new Error("test:db só roda contra banco local");

const prisma = getPrisma();
let userId = "";
let otherId = "";
let bank = "";
let savings = "";
let card = "";

const balance = async (id: string) => Number((await prisma.account.findUniqueOrThrow({ where: { id } })).currentBalance);
const balances = async () => [await balance(bank), await balance(savings), await balance(card)];
const day = today().toISOString().slice(0, 10);
const base = { type: "EXPENSE" as const, description: "Teste", date: day, amount: 100 };

before(async () => {
  const user = (suffix: string) =>
    prisma.user.create({ data: { email: `ledger-${suffix}-${Date.now()}@test.local`, name: suffix } });
  userId = (await user("a")).id;
  otherId = (await user("b")).id;
  const account = async (name: string, type: "CHECKING" | "SAVINGS" | "CREDIT_CARD", currentBalance: number) =>
    (await prisma.account.create({ data: { userId, name, type, currentBalance, creditLimit: 5000, closingDay: 10, dueDay: 17 } })).id;
  bank = await account("Banco", "CHECKING", 1000);
  savings = await account("Poupança", "SAVINGS", 0);
  card = await account("Cartão", "CREDIT_CARD", 0);
});

after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: [userId, otherId] } } });
  await prisma.$disconnect();
});

test("pendente, pagar, editar, transferir e excluir", async () => {
  const { id } = await createTransactions(userId, { ...base, accountId: bank, isPaid: false });
  assert.deepEqual(await balances(), [1000, 0, 0]);
  const summary = await getMonthSummary(userId, day.slice(0, 7));
  assert.deepEqual([summary.currentBalance, summary.predictedBalance, summary.expensePending], [1000, 900, 100]);
  await setPaid(userId, [id], true);
  await setPaid(userId, [id], true);
  assert.deepEqual(await balances(), [900, 0, 0]);
  await editTransaction(userId, id, { amount: 150 });
  assert.deepEqual(await balances(), [850, 0, 0]);
  await editTransaction(userId, id, { type: "TRANSFER", transferAccountId: savings });
  assert.deepEqual(await balances(), [850, 150, 0]);
  await editTransaction(userId, id, { type: "EXPENSE", accountId: card });
  assert.deepEqual(await balances(), [1000, 0, 150]);
  // Excluir duas vezes ao mesmo tempo ajusta o saldo uma vez só.
  const results = await Promise.allSettled([removeTransactions(userId, id), removeTransactions(userId, id)]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.deepEqual(await balances(), [1000, 0, 0]);
});

test("parcelas no cartão, fatura, pagamento e estorno", async () => {
  const { ids } = await createTransactions(userId, { ...base, accountId: card, installments: { count: 3 } });
  assert.equal(await balance(card), 100);
  const rows = await prisma.transaction.findMany({ where: { id: { in: ids } }, orderBy: { installmentNumber: "asc" } });
  assert.equal(new Set(rows.map((r) => r.invoiceMonth)).size, 3);
  const month = rows[0].invoiceMonth!;

  await assert.rejects(payCardInvoice(userId, { cardId: card, month, accountId: bank, amount: 40 }), /maior/);
  const both = await Promise.allSettled([1, 2].map(() => payCardInvoice(userId, { cardId: card, month, accountId: bank })));
  assert.equal(both.filter((r) => r.status === "fulfilled").length, 1);
  assert.deepEqual(await balances(), [966.66, 0, 66.66]);
  const invoice = await getInvoice(userId, card, month);
  assert.equal(invoice?.invoice.status, "PAID");
  assert.equal((await getCardsOverview(userId)).cards[0].available, 4933.34);
  // O pagamento não é despesa.
  assert.equal((await getMonthSummary(userId, day.slice(0, 7))).expense, 33.34);

  await undoCardPayment(userId, invoice!.payments[0].id);
  assert.deepEqual(await balances(), [1000, 0, 100]);
  await editTransaction(userId, ids[1], { description: "Novo", amount: 50 }, "FORWARD");
  assert.equal(await balance(card), 133.34);
  await removeTransactions(userId, ids[0], "ALL");
  assert.equal(await balance(card), 0);
});

test("parcelas em conta: só a primeira paga; exclusão em lote", async () => {
  const { ids } = await createTransactions(userId, {
    ...base,
    accountId: bank,
    installments: { count: 4, amountMode: "EACH" },
  });
  assert.equal(await balance(bank), 900);
  await removeMany(userId, ids);
  assert.equal(await balance(bank), 1000);
});

test("lançamento fixo respeita pendente e fatura", async () => {
  const past = new Date(today());
  past.setUTCMonth(past.getUTCMonth() - 1, 1);
  const date = past.toISOString().slice(0, 10);
  await createTransactions(userId, { ...base, date, accountId: bank, repeatMonthly: true, repeatCreatesPaid: false });
  await createTransactions(userId, { ...base, date, accountId: card, repeatMonthly: true });
  await applyDueRecurring(userId);
  const generated = await prisma.transaction.findMany({
    where: { account: { userId }, recurringRuleId: { not: null }, date: { gt: past } },
  });
  assert.equal(generated.length, 2);
  assert.equal(generated.find((t) => t.accountId === bank)?.isPaid, false);
  assert.ok(generated.find((t) => t.accountId === card)?.invoiceMonth);
  assert.deepEqual(await balances(), [900, 0, 200]);
});

test("parcela movida sozinha para o cartão continua certa na edição em grupo", async () => {
  const before = await balances();
  const { ids } = await createTransactions(userId, { ...base, accountId: bank, installments: { count: 2, amountMode: "EACH" } });
  await editTransaction(userId, ids[1], { accountId: card });
  await editTransaction(userId, ids[0], { amount: 70 }, "ALL");
  assert.deepEqual(await balances(), [before[0] - 70, before[1], before[2] + 70]);
  const rows = await prisma.transaction.findMany({ where: { id: { in: ids } }, orderBy: { installmentNumber: "asc" } });
  assert.deepEqual(rows.map((r) => r.invoiceMonth !== null), [false, true]);
  await removeMany(userId, ids);
  assert.deepEqual(await balances(), before);
});

test("consultas: início, calendário, desempenho, tags e ignorados", async () => {
  const month = day.slice(0, 7);
  const tag = await prisma.tag.create({ data: { userId, name: "viagem" } });
  const earlier = await getMonthSummary(userId, month);
  await createTransactions(userId, { ...base, accountId: bank, categoryId: null, tagIds: [tag.id] });
  await createTransactions(userId, { ...base, accountId: bank, amount: 999, isIgnored: true });
  const home = await getHomeSummary(userId, month);
  assert.equal(home.spent, earlier.spent + 100);
  assert.equal(home.expenseByCategory.reduce((s, c) => s + Math.round(c.total * 100), 0), Math.round(home.spent * 100));
  assert.equal((await getTags(userId, month))[0].expense, 100);
  assert.equal((await getTransactions({ userId, tagId: tag.id })).total, 1);
  assert.ok((await getCalendar(userId, month)).some((d) => d.date === day));
  assert.equal((await getPerformance(userId, month)).current.month, month);
  assert.ok(await getInvoiceHistory(userId, card));
  assert.equal(await getInvoiceHistory(otherId, card), null);
});

test("outro usuário não lê nem altera", async () => {
  const { id } = await createTransactions(userId, { ...base, accountId: bank });
  const before = await balances();
  await assert.rejects(createTransactions(otherId, { ...base, accountId: bank }), /Conta não encontrada/);
  await assert.rejects(editTransaction(otherId, id, { amount: 1 }), /não encontrada/);
  await assert.rejects(removeTransactions(otherId, id), /não encontrada/);
  await assert.rejects(removeMany(otherId, [id]), /não encontrada/);
  await assert.rejects(setPaid(otherId, [id], false), /não encontrada/);
  await assert.rejects(payCardInvoice(otherId, { cardId: card, month: day.slice(0, 7) }), /Cartão não encontrado/);
  assert.equal(await getInvoice(otherId, card), null);
  assert.deepEqual(await balances(), before);
});
