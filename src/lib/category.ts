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

/** Ordem escolhida pelo usuário; o que não está nela vem depois, mantendo a ordem original. */
export function sortByOrder<T extends { id: string }>(items: T[], order: string[]): T[] {
  const position = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (position.get(a.id) ?? order.length) - (position.get(b.id) ?? order.length));
}

/** Nova ordem depois de mover `id` uma posição entre as irmãs (lista como aparece na tela). */
export function moveInOrder(order: string[], siblings: string[], id: string, direction: "up" | "down"): string[] {
  const from = siblings.indexOf(id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from < 0 || to < 0 || to >= siblings.length) return order;
  const next = [...siblings];
  [next[from], next[to]] = [next[to], next[from]];
  return [...order.filter((x) => !next.includes(x)), ...next];
}
