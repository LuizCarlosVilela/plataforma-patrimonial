import Link from "next/link";
import { CategoryList } from "@/components/categories/category-list";
import { CategoryFields, type CategoryItem } from "@/components/categories/category-row";
import { CreateCategoryForm } from "@/components/categories/create-category-form";
import { sortByOrder } from "@/lib/category";
import { fieldClass } from "@/lib/form";
import { getPrisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";

const TABS = [
  { id: "expense", label: "Despesas" },
  { id: "income", label: "Receitas" },
  { id: "archived", label: "Arquivadas" },
];

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const requested = (await searchParams).tab;
  const tab = TABS.some((t) => t.id === requested) ? requested! : "expense";
  const [rows, profile] = await Promise.all([
    getPrisma().category.findMany({
      where: { OR: [{ userId: null }, { userId: user.id }] },
      orderBy: { name: "asc" },
    }),
    getPrisma().user.findUniqueOrThrow({ where: { id: user.id }, select: { categoryOrder: true } }),
  ]);
  const all: CategoryItem[] = sortByOrder(rows, profile.categoryOrder).map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
    icon: c.icon,
    kind: c.kind,
    parentId: c.parentId,
    own: c.userId === user.id,
    archived: c.archivedAt !== null,
  }));
  const visible = all.filter((c) =>
    tab === "archived" ? c.archived : !c.archived && c.kind !== (tab === "income" ? "EXPENSE" : "INCOME"),
  );
  const parents = all.filter((c) => !c.parentId && !c.archived);
  const kind = tab === "income" ? "INCOME" : "EXPENSE";

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Categorias</h1>
      <nav className="flex gap-1" aria-label="Tipos de categoria">
        {TABS.map((t) => (
          <Link key={t.id} href={`/categories?tab=${t.id}`} className={cn("px-3 py-1.5 rounded-lg text-sm", tab === t.id ? "bg-indigo-600" : "text-slate-400")}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab !== "archived" && (
        <CreateCategoryForm key={tab}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input name="name" aria-label="Nome da categoria" placeholder="Nome" required maxLength={50} className={fieldClass} />
            <select name="parentId" aria-label="Categoria principal" className={fieldClass}>
              <option value="">Categoria principal</option>
              {parents.map((c) => (
                <option key={c.id} value={c.id}>Subcategoria de {c.name}</option>
              ))}
            </select>
          </div>
          <CategoryFields kind={kind} />
        </CreateCategoryForm>
      )}

      <CategoryList key={tab} items={visible} />
    </div>
  );
}
