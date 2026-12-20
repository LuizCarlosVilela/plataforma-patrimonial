// Fluxos de dinheiro contra um Postgres descartável com o schema aplicado:
// DATABASE_URL=postgresql://...@127.0.0.1:55432/origin npm run test:db
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getPrisma } from "@/lib/prisma";
import { shiftMonth, today } from "@/lib/finance";
import { applyDueRecurring } from "@/server/recurring";
import { getCardsOverview, getInvoice, getInvoiceHistory } from "@/server/queries/invoices";
import { getCalendar, getHomeSummary, getMonthSummary, getPerformance, getPeriodSummary, getTags } from "@/server/queries/home";
import { getTransactions } from "@/server/queries/transactions";
import { deletionImpact, editAccount, insertAccount, removeAccount } from "./accounts";
import { payCardInvoice, undoCardPayment } from "./invoices";
import { createTransactions, editTransaction, removeMany, removeTransactions, setPaid, type TransactionInput } from "./transactions";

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
  await prisma.user.deleteMany({ where: { OR: [{ id: { in: [userId, otherId] } }, { email: { startsWith: "fixa-" } }, { email: { startsWith: "cartao-" } }] } });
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

const nextMonth = shiftMonth(day.slice(0, 7), 1);
const lastMonth = `${shiftMonth(day.slice(0, 7), -1)}-01`;
const series = (ruleId: string) => prisma.transaction.findMany({ where: { recurringRuleId: ruleId }, orderBy: { date: "asc" } });

/** Usuário isolado com uma fixa de 100 iniciada no mês passado (dois lançamentos já vencidos). */
async function fixed(extra: Partial<TransactionInput> = {}) {
  const owner = (await prisma.user.create({ data: { email: `fixa-${crypto.randomUUID()}@test.local`, name: "f" } })).id;
  const account = await insertAccount(owner, { name: "Banco", type: "CHECKING", balance: 1000 });
  const { id } = await createTransactions(owner, { ...base, accountId: account.id, date: lastMonth, repeatMonthly: true, ...extra });
  await applyDueRecurring(owner);
  const ruleId = (await prisma.transaction.findUniqueOrThrow({ where: { id } })).recurringRuleId!;
  return { owner, account: account.id, id, ruleId };
}

test("fixa: excluir todos ou os próximos encerra a repetição", async () => {
  const all = await fixed();
  assert.equal(await balance(all.account), 800);
  assert.equal((await removeTransactions(all.owner, all.id, "ALL")).count, 2);
  assert.equal(await balance(all.account), 1000);
  assert.equal(await prisma.recurringRule.count({ where: { id: all.ruleId } }), 0);

  const forward = await fixed();
  const second = (await series(forward.ruleId))[1];
  assert.equal((await removeTransactions(forward.owner, second.id, "FORWARD")).count, 1);
  assert.equal(await balance(forward.account), 900);
  assert.equal(await prisma.recurringRule.count({ where: { id: forward.ruleId } }), 0);
  assert.equal((await getMonthSummary(forward.owner, nextMonth)).expense, 0);
});

test("fixa: editar todos ou os próximos altera os lançamentos existentes", async () => {
  const { owner, account, id, ruleId } = await fixed();
  assert.equal((await editTransaction(owner, id, { amount: 150 }, "ALL")).count, 2);
  assert.equal(await balance(account), 700);
  const second = (await series(ruleId))[1];
  assert.equal((await editTransaction(owner, second.id, { amount: 200 }, "FORWARD")).count, 1);
  assert.deepEqual((await series(ruleId)).map((r) => Number(r.amount)), [150, 200]);
  assert.equal((await getMonthSummary(owner, nextMonth)).expense, 200);
});

test("fixa: prevista nos meses futuros, sem duplicar ao vencer, mantendo observação, tags e ignorar", async () => {
  const { owner, account, ruleId } = await fixed({ notes: "contrato", repeatCreatesPaid: false });
  const summary = await getMonthSummary(owner, nextMonth);
  assert.deepEqual([summary.expense, summary.expensePending], [100, 100]);
  // 900 no banco, menos o pendente deste mês, menos o previsto do próximo.
  assert.deepEqual([summary.currentBalance, summary.predictedBalance], [900, 700]);
  const range = { from: `${nextMonth}-01`, to: `${nextMonth}-28` };
  const listed = await getTransactions({ userId: owner, ...range });
  assert.deepEqual([listed.total, listed.items[0].isPredicted], [1, true]);
  assert.equal((await getCalendar(owner, nextMonth))[0].expense, 100);
  assert.equal((await getPeriodSummary(owner, range)).spent, 100);
  assert.equal((await getPeriodSummary(owner, {})).spent, 200);

  const tag = await prisma.tag.create({ data: { userId: owner, name: "casa" } });
  await prisma.recurringRule.update({ where: { id: ruleId }, data: { tagIds: [tag.id, "apagada"], isIgnored: true } });
  // Vence: a prevista vira lançamento uma única vez.
  await prisma.recurringRule.update({ where: { id: ruleId }, data: { nextDate: today() } });
  await applyDueRecurring(owner);
  await applyDueRecurring(owner);
  const rows = await prisma.transaction.findMany({ where: { recurringRuleId: ruleId, date: today() }, include: { tags: true } });
  const generated = rows.filter((r) => r.date.toISOString().slice(0, 10) !== lastMonth);
  assert.equal(generated.length, 1);
  assert.deepEqual([generated[0].notes, generated[0].isIgnored, generated[0].tags.map((t) => t.tagId)], ["contrato", true, [tag.id]]);
  assert.equal(await balance(account), 900);
});

test("cartão: fatura em aberto do cadastro e ajuste entram na fatura e podem ser pagos", async () => {
  const owner = (await prisma.user.create({ data: { email: `cartao-${crypto.randomUUID()}@test.local`, name: "c" } })).id;
  const source = await insertAccount(owner, { name: "Banco", type: "CHECKING", balance: 1000 });
  const form = { name: "Cartão", type: "CREDIT_CARD" as const, balance: 300, creditLimit: 5000, closingDay: 10, dueDay: 17 };
  const created = await insertAccount(owner, form);
  const current = async () => (await getInvoice(owner, created.id))!.invoice;
  assert.deepEqual([await balance(created.id), (await current()).remaining], [300, 300]);
  assert.equal((await getMonthSummary(owner, day.slice(0, 7))).expense, 0);

  await editAccount(owner, created.id, { ...form, balance: 350, previousBalance: 300 });
  assert.deepEqual([await balance(created.id), (await current()).remaining], [350, 350]);
  await payCardInvoice(owner, { cardId: created.id, month: (await current()).month, accountId: source.id });
  assert.deepEqual([await balance(created.id), await balance(source.id), (await current()).remaining], [0, 650, 0]);
});

/** Cartão que fecha dia 10, com compras nas faturas dos meses dados (deslocamento a partir da aberta). */
async function cardWithPurchases(purchases: [offset: number, amount: number][]) {
  const owner = (await prisma.user.create({ data: { email: `cartao-${crypto.randomUUID()}@test.local`, name: "c" } })).id;
  const source = await insertAccount(owner, { name: "Banco", type: "CHECKING", balance: 1000 });
  const form = { name: "Cartão", type: "CREDIT_CARD" as const, balance: 0, creditLimit: 5000, closingDay: 10, dueDay: 17 };
  const { id } = await insertAccount(owner, form);
  const open = (await getInvoice(owner, id))!.invoice.month;
  const at = (offset: number) => shiftMonth(open, offset);
  for (const [offset, amount] of purchases) await createTransactions(owner, { ...base, accountId: id, amount, invoiceMonth: at(offset) });
  const setOpenAmount = async (value: number) =>
    editAccount(owner, id, { ...form, balance: value, previousBalance: await balance(id) });
  /** Total menos pago das faturas em -2, -1, 0 e +1. */
  const nets = async () =>
    Promise.all(
      [-2, -1, 0, 1].map(async (offset) => {
        const { invoice } = (await getInvoice(owner, id, at(offset)))!;
        return Math.round((invoice.total - invoice.paid) * 100) / 100;
      }),
    );
  const pay = (offset: number, amount?: number) => payCardInvoice(owner, { cardId: id, month: at(offset), accountId: source.id, amount });
  return { owner, id, at, setOpenAmount, nets, pay };
}

test("cartão: reduzir a fatura em aberto quita primeiro as faturas mais antigas", async () => {
  const c = await cardWithPurchases([[-2, 200], [-1, 100.1], [0, 50], [1, 30]]);
  await c.pay(-2, 40);

  await c.setOpenAmount(150);
  assert.deepEqual([await balance(c.id), await c.nets()], [150, [0, 70, 50, 30]]);
  await c.setOpenAmount(0);
  assert.deepEqual([await balance(c.id), await c.nets()], [0, [0, 0, 0, 0]]);
  await assert.rejects(c.pay(-2), /não tem valor/);
  assert.equal((await getCardsOverview(c.owner)).cards[0].pending.length, 0);

  // Compra depois do ajuste é devida inteira e, paga, zera o cartão.
  await createTransactions(c.owner, { ...base, accountId: c.id, amount: 80 });
  await c.pay(0);
  assert.equal(await balance(c.id), 0);
  assert.equal((await getCardsOverview(c.owner)).cards[0].available, 5000);
});

test("cartão: redução além da dívida vira crédito na aberta; aumento consome o crédito", async () => {
  const c = await cardWithPurchases([[-1, 200]]);
  await c.setOpenAmount(-50);
  assert.deepEqual([await balance(c.id), await c.nets()], [-50, [0, 0, -50, 0]]);
  await c.setOpenAmount(25);
  assert.deepEqual([await balance(c.id), await c.nets()], [25, [0, 0, 25, 0]]);
});

test("cartão: ajuste abate crédito de fatura paga na dívida de outra", async () => {
  const c = await cardWithPurchases([[-2, 100], [-1, 70]]);
  await c.pay(-2);
  const paid = await prisma.transaction.findFirstOrThrow({ where: { accountId: c.id, invoiceMonth: c.at(-2) } });
  await removeTransactions(c.owner, paid.id);
  assert.deepEqual([await balance(c.id), await c.nets()], [-30, [-100, 70, 0, 0]]);
  await c.setOpenAmount(-40);
  assert.deepEqual([await balance(c.id), await c.nets()], [-40, [0, 0, -40, 0]]);
});

test("cartão: saldo antigo fora das faturas é reduzido sem criar crédito", async () => {
  const c = await cardWithPurchases([[-1, 100]]);
  await prisma.account.update({ where: { id: c.id }, data: { currentBalance: { increment: 60 } } });
  await c.setOpenAmount(0);
  assert.deepEqual([await balance(c.id), await c.nets()], [0, [0, 0, 0, 0]]);
});

test("conta: salvar o formulário não desfaz saldo alterado em outra tela", async () => {
  const { owner, account } = await fixed();
  const form = { name: "Renomeada", type: "CHECKING" as const };
  // Formulário aberto quando o saldo era 1000; hoje é 800.
  await editAccount(owner, account, { ...form, balance: 1000, previousBalance: 1000 });
  assert.equal(await balance(account), 800);
  await editAccount(owner, account, { ...form, balance: 1050, previousBalance: 1000 });
  assert.equal(await balance(account), 850);
});

test("conta: exclusão avisa o que apaga e é bloqueada com transferências", async () => {
  const { owner, account } = await fixed();
  const other = await insertAccount(owner, { name: "Outra", type: "SAVINGS", balance: 0 });
  assert.deepEqual(await deletionImpact(owner, account), { transactions: 2, recurring: 1, payments: 0, transfers: 0 });
  await assert.rejects(removeAccount(otherId, account), /não encontrada/);
  const { id } = await createTransactions(owner, { ...base, type: "TRANSFER", accountId: account, transferAccountId: other.id });
  await assert.rejects(removeAccount(owner, account), /transferências/);
  await assert.rejects(removeAccount(owner, other.id), /transferências/);
  await removeTransactions(owner, id);
  await removeAccount(owner, account);
  assert.equal(await prisma.account.count({ where: { id: account } }), 0);
});

test("compra no cartão: mudar a data recalcula a fatura; 'pela data' desfaz a escolha", async () => {
  const month = async (id: string) => (await prisma.transaction.findUniqueOrThrow({ where: { id } })).invoiceMonth;
  const { id } = await createTransactions(userId, { ...base, accountId: card, date: "2027-01-05" });
  assert.equal(await month(id), "2027-01");
  await editTransaction(userId, id, { date: "2027-01-15" });
  assert.equal(await month(id), "2027-02");
  await editTransaction(userId, id, { invoiceMonth: "2027-05" });
  await editTransaction(userId, id, { description: "outra" });
  assert.equal(await month(id), "2027-05");
  await editTransaction(userId, id, { invoiceMonth: null });
  assert.equal(await month(id), "2027-02");
  await removeTransactions(userId, id);
});

test("cartão: compra excluída de fatura paga vira crédito das seguintes", async () => {
  const c = await cardWithPurchases([[-2, 100], [-1, 70], [0, 50]]);
  await c.pay(-2);
  const paid = await prisma.transaction.findFirstOrThrow({ where: { accountId: c.id, invoiceMonth: c.at(-2) } });
  await removeTransactions(c.owner, paid.id);
  assert.equal(await balance(c.id), 20);

  const at = async (offset: number) => (await getInvoice(c.owner, c.id, c.at(offset)))!.invoice;
  assert.deepEqual([(await at(-1)).remaining, (await at(-1)).credit, (await at(-1)).status], [0, 70, "PAID"]);
  assert.deepEqual([(await at(0)).remaining, (await at(0)).credit], [20, 30]);
  await assert.rejects(c.pay(-1), /não tem valor/);
  await assert.rejects(c.pay(0, 50), /maior/);
  await c.pay(0);
  assert.equal(await balance(c.id), 0);
  assert.equal((await getCardsOverview(c.owner)).cards[0].pending.length, 0);
});

test("cartão: estorno em fatura já paga abate a próxima", async () => {
  const c = await cardWithPurchases([[-1, 100]]);
  await c.pay(-1);
  await createTransactions(c.owner, { ...base, type: "INCOME", accountId: c.id, amount: 30.1, invoiceMonth: c.at(-1) });
  await createTransactions(c.owner, { ...base, accountId: c.id, amount: 80 });
  await c.pay(0);
  assert.deepEqual([await balance(c.id), (await getInvoice(c.owner, c.id))!.payments[0].amount], [0, 49.9]);
});

test("cartão: fatura em aberto negativa abate as faturas futuras", async () => {
  const c = await cardWithPurchases([]);
  await c.setOpenAmount(-50);
  await createTransactions(c.owner, { ...base, accountId: c.id, amount: 30, invoiceMonth: c.at(1) });
  await createTransactions(c.owner, { ...base, accountId: c.id, amount: 80, invoiceMonth: c.at(2) });
  await assert.rejects(c.pay(1), /não tem valor/);
  await c.pay(2);
  assert.equal(await balance(c.id), 0);
});
