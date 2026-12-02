import { ActionForm, DeleteButton } from "@/components/forms/action-form";
import { fieldClass } from "@/lib/form";
import { getPrisma } from "@/lib/prisma";
import { createCategory, deleteCategory } from "@/server/actions/categories";
import { requireUser } from "@/server/auth/session";

export default async function CategoriesPage() {
  const user = await requireUser();
  const all = await getPrisma().category.findMany({
    where: { OR: [{ userId: null }, { userId: user.id }] },
    orderBy: { name: "asc" },
  });
  const roots = all.filter((c) => !c.parentId);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Categorias</h1>
      <ActionForm action={createCategory} submitLabel="Criar categoria" testId="category-form">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input name="name" aria-label="Nome da categoria" placeholder="Nome" required maxLength={50} className={fieldClass} />
          <select name="parentId" aria-label="Categoria principal" className={fieldClass}>
            <option value="">Categoria principal</option>
            {roots.map((c) => (
              <option key={c.id} value={c.id}>
                Subcategoria de {c.name}
              </option>
            ))}
          </select>
        </div>
      </ActionForm>

      {roots.map((root) => (
        <div key={root.id} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
          {[root, ...all.filter((c) => c.parentId === root.id)].map((c) => (
            <div key={c.id} data-testid="category-item" className={`flex items-center justify-between gap-2 text-sm min-h-9 ${c.parentId ? "pl-6 text-slate-400" : "text-white font-medium"}`}>
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color ?? "#94a3b8" }} />
                {c.name}
              </span>
              {c.userId === user.id && <DeleteButton action={deleteCategory} id={c.id} label={c.name} />}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
