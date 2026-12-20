// Filtros da exportação contra um Postgres descartável (ver ledger.db.test.ts).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { getPrisma } from "@/lib/prisma";
import { today } from "@/lib/finance";
import { getExport, parseExportFilters } from "@/server/queries/export";
import { insertAccount } from "./accounts";
import { createTransactions } from "./transactions";

const host = new URL(process.env.DATABASE_URL ?? "postgresql://invalid").hostname;
if (host !== "127.0.0.1" && host !== "localhost") throw new Error("test:db só roda contra banco local");

const prisma = getPrisma();
const users: string[] = [];

after(async () => {
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

test("exportação filtra por período, conta, tipo e situação, só do dono", async () => {
  for (let i = 0; i < 2; i += 1) {
    users.push((await prisma.user.create({ data: { email: `export-${crypto.randomUUID()}@test.local`, name: "e" } })).id);
  }
  const [owner, other] = users;
  const account = await insertAccount(owner, { name: "Banco", type: "CHECKING", balance: 0 });
  const date = today().toISOString().slice(0, 10);
  const add = (type: "INCOME" | "EXPENSE", description: string, extra = {}) =>
    createTransactions(owner, { accountId: account.id, type, amount: 10, description, date, ...extra });
  await add("EXPENSE", "paga");
  await add("EXPENSE", "pendente", { isPaid: false });
  await add("INCOME", "antiga", { date: "2020-01-15" });

  const names = async (userId: string, params: Record<string, string>) =>
    (await getExport(userId, parseExportFilters(params))).items.map((t) => t.description).sort();
  assert.deepEqual(await names(owner, {}), ["paga", "pendente"]);
  assert.deepEqual(await names(owner, { status: "pending", accountId: account.id }), ["pendente"]);
  assert.deepEqual(await names(owner, { status: "paid", type: "EXPENSE" }), ["paga"]);
  assert.deepEqual(await names(owner, { from: "2020-01-31", to: "2020-01-01" }), ["antiga"]);
  assert.deepEqual(await names(other, { accountId: account.id }), []);
});
