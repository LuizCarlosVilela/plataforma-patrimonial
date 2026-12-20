// Importação contra um Postgres descartável (ver ledger.db.test.ts).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getPrisma } from "@/lib/prisma";
import { today } from "@/lib/finance";
import { insertAccount } from "./accounts";
import { confirmImport, previewImport } from "./imports";
import { payCardInvoice } from "./invoices";
import { createTransactions } from "./transactions";

const host = new URL(process.env.DATABASE_URL ?? "postgresql://invalid").hostname;
if (host !== "127.0.0.1" && host !== "localhost") throw new Error("test:db só roda contra banco local");

const prisma = getPrisma();
let owner = "";
let other = "";

const balance = async (id: string) => Number((await prisma.account.findUniqueOrThrow({ where: { id } })).currentBalance);
const file = (text: string) => new TextEncoder().encode(text);
const day = today().toISOString().slice(0, 10);
const br = day.split("-").reverse().join("/");
const csv = file(`Data;Descrição;Valor\n${br};Mercado;-100,00\n${br};Salário;500,00\n${br};Café;-10,00\n${br};Café;-10,00\n01/01/2099;Futuro;-1,00\n`);

before(async () => {
  const user = async () => (await prisma.user.create({ data: { email: `import-${crypto.randomUUID()}@test.local`, name: "i" } })).id;
  owner = await user();
  other = await user();
});

after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: [owner, other] } } });
  await prisma.$disconnect();
});

test("importa uma vez, avisa parecidos e ajusta o saldo", async () => {
  const account = await insertAccount(owner, { name: "Banco", type: "CHECKING", balance: 1000 });
  await createTransactions(owner, { accountId: account.id, type: "EXPENSE", amount: 100, description: "manual", date: day });
  const input = { accountId: account.id, bytes: csv };

  const preview = await previewImport(owner, input);
  assert.deepEqual(preview.rows.map((r) => r.status), ["SIMILAR", "NEW", "NEW", "NEW", "NEW"]);
  const picked = preview.rows.flatMap((r, i) => (r.status === "NEW" ? [i] : []));
  const both = await Promise.all([1, 2].map(() => confirmImport(owner, input, picked)));
  assert.deepEqual(both.map((r) => r.count).sort(), [0, 4]);
  // 900 + 500 - 10 - 10; a linha futura fica pendente.
  assert.equal(await balance(account.id), 1380);
  const again = await previewImport(owner, input);
  assert.deepEqual(again.rows.map((r) => r.status), ["SIMILAR", "IMPORTED", "IMPORTED", "IMPORTED", "IMPORTED"]);

  // O mesmo arquivo em outra conta, de outro usuário, entra normalmente.
  const theirs = await insertAccount(other, { name: "Banco", type: "CHECKING", balance: 0 });
  const mine = await previewImport(other, { accountId: theirs.id, bytes: csv });
  assert.equal((await confirmImport(other, { accountId: theirs.id, bytes: csv }, mine.rows.map((_, i) => i))).count, 5);
  assert.equal(await balance(theirs.id), 380);
});

test("cartão: compras entram na fatura e aumentam o devido", async () => {
  const card = await insertAccount(owner, { name: "Cartão", type: "CREDIT_CARD", balance: 0, creditLimit: 5000, closingDay: 10, dueDay: 17 });
  const input = { accountId: card.id, bytes: file("date,title,amount\n2026-03-05,Uber,23.90\n"), invert: true };
  const { rows, isCard } = await previewImport(owner, input);
  assert.equal(isCard, true);
  await confirmImport(owner, input, rows.map((_, i) => i));
  const tx = await prisma.transaction.findFirstOrThrow({ where: { accountId: card.id } });
  assert.deepEqual([tx.type, tx.invoiceMonth, await balance(card.id)], ["EXPENSE", "2026-03", 23.9]);
});

test("transferência recebida e pagamento de fatura aparecem como já lançados", async () => {
  const account = await insertAccount(owner, { name: "Origem", type: "CHECKING", balance: 1000 });
  const savings = await insertAccount(owner, { name: "Destino", type: "SAVINGS", balance: 0 });
  const card = await insertAccount(owner, { name: "C2", type: "CREDIT_CARD", balance: 70, creditLimit: 5000, closingDay: 10, dueDay: 17 });
  await createTransactions(owner, { accountId: account.id, transferAccountId: savings.id, type: "TRANSFER", amount: 30, description: "t", date: day });
  const month = (await prisma.transaction.findFirstOrThrow({ where: { accountId: card.id } })).invoiceMonth!;
  await payCardInvoice(owner, { cardId: card.id, month, accountId: account.id });

  const status = async (accountId: string, lines: string) =>
    (await previewImport(owner, { accountId, bytes: file(`Data;Descrição;Valor\n${lines}`) })).rows.map((r) => r.status);
  assert.deepEqual(await status(account.id, `${br};TED;-30,00\n${br};Fatura;-70,00\n`), ["SIMILAR", "SIMILAR"]);
  assert.deepEqual(await status(savings.id, `${br};TED;30,00\n`), ["SIMILAR"]);
});

test("conta alheia e arquivo grande são recusados", async () => {
  const account = await insertAccount(owner, { name: "Outra", type: "CHECKING", balance: 0 });
  await assert.rejects(previewImport(other, { accountId: account.id, bytes: csv }), /Conta não encontrada/);
  await assert.rejects(confirmImport(other, { accountId: account.id, bytes: csv }, []), /Conta não encontrada/);
  await assert.rejects(previewImport(owner, { accountId: account.id, bytes: new Uint8Array(900 * 1024) }), /muito grande/);
});
