export type CategoryKindValue = "INCOME" | "EXPENSE" | null;

const normalize = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");

/** Categoria com o mesmo nome (sem diferenciar maiúsculas) no mesmo tipo. Tipo nulo vale para os dois. */
export function findDuplicateCategory<T extends { id: string; name: string; kind: CategoryKindValue }>(
  categories: T[],
  candidate: { id?: string; name: string; kind: CategoryKindValue },
): T | undefined {
  const name = normalize(candidate.name);
  return categories.find(
    (c) => c.id !== candidate.id && normalize(c.name) === name && (!c.kind || !candidate.kind || c.kind === candidate.kind),
  );
}
