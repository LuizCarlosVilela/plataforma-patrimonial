export const HOME_SECTIONS = [
  { id: "networth", label: "Patrimônio líquido", default: true },
  { id: "actions", label: "Botões de nova despesa e receita", default: true },
  { id: "goals", label: "Planejamento e metas", default: true },
  { id: "cashflow", label: "Receitas e despesas do mês, com gráfico", default: true },
  { id: "invoices", label: "Faturas dos cartões", default: true },
  { id: "budget", label: "Resumo do orçamento", default: true },
  { id: "transactions", label: "Transações do mês", default: true },
  { id: "mapa", label: "Método MAPA", default: false },
] as const;

export type HomeSection = (typeof HOME_SECTIONS)[number]["id"];

export const homeCookieName = (userId: string) => `home_${userId}`;

/** Seções criadas depois: aparecem para quem salvou a escolha antes delas existirem. */
const ADDED: HomeSection[] = ["invoices", "budget"];
export const HOME_VERSION = "v2";

/** Cookie ausente = padrão; vazio = tudo oculto. */
export function parseHomeSections(value: string | undefined): Set<HomeSection> {
  const chosen = value?.split(".");
  if (value && !chosen!.includes(HOME_VERSION)) chosen!.push(...ADDED);
  return new Set(HOME_SECTIONS.filter((s) => (chosen ? chosen.includes(s.id) : s.default)).map((s) => s.id));
}
