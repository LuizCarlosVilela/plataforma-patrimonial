// Filtro dos relatórios e favoritos contra um Postgres local descartável.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { today } from "@/lib/finance";
import { getPrisma } from "@/lib/prisma";
import { getEntryData } from "@/server/queries/entry";
import { getCategoryReport, getMonthlySeries } from "@/server/queries/home";
import { createTransactions } from "./transactions";

const host = new URL(process.env.DATABASE_URL ?? "postgresql://invalid").hostname;
if (host !== "127.0.0.1" && host !== "localhost") throw new Error("test:db só roda contra banco local");

const prisma = getPrisma();
let userId = "";

after(async () => {
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

test("relatório filtrado, favoritos e ordem das categorias", async () => {
  userId = (await prisma.user.create({ data: { email: `extras-${Date.now()}@test.local`, name: "extras" } })).id;
  const account = async (name: string) => (await prisma.account.create({ data: { userId, name, type: "CHECKING" } })).id;
  const [a, b] = [await account("A"), await account("B")];
  const category = async (name: string, parentId?: string) => (await prisma.category.create({ data: { userId, name, parentId } })).id;
  const home = await category("Zz Casa");
  const rent = await category("Zz Aluguel", home);
  const tag = (await prisma.tag.create({ data: { userId, name: "fixo" } })).id;

  const date = today().toISOString().slice(0, 10);
  const month = date.slice(0, 7);
  const base = { type: "EXPENSE" as const, date };
  const first = await createTransactions(userId, { ...base, accountId: a, amount: 10, description: "Um", categoryId: rent, tagIds: [tag] });
  await createTransactions(userId, { ...base, accountId: b, amount: 20, description: "Dois", isPaid: false, repeatMonthly: true });

  const total = async (filter: Parameters<typeof getCategoryReport>[2]) =>
    (await getCategoryReport(userId, month, filter)).expense.reduce((s, c) => s + c.total, 0);
  assert.equal(await total({}), 30);
  assert.equal(await total({ accountId: a }), 10);
  // A categoria principal inclui as subcategorias.
  assert.equal(await total({ categoryId: home }), 10);
  assert.equal(await total({ tagId: tag }), 10);
  assert.equal(await total({ isPaid: false }), 20);
  assert.equal(await total({ isPaid: true }), 10);
  assert.equal((await getMonthlySeries(userId, month, 2, { accountId: b }))[1].spent, 20);

  await prisma.transaction.update({ where: { id: first.id }, data: { isFavorite: true } });
  await prisma.user.update({ where: { id: userId }, data: { categoryOrder: [rent, home] } });
  const data = await getEntryData(userId);
  assert.deepEqual(data.favorites.map((f) => [f.kind, f.description, f.amount, f.categoryId, f.tagIds]), [["EXPENSE", "Um", 10, rent, [tag]]]);
  assert.deepEqual(data.categories.slice(0, 2).map((c) => c.id), [rent, home]);
});
