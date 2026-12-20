export const HOME_SECTIONS = [
  { id: "networth", label: "Patrimônio líquido", default: true },
  { id: "actions", label: "Botões de nova despesa e receita", default: true },
  { id: "goals", label: "Planejamento e metas", default: true },
  { id: "cashflow", label: "Receitas e despesas do mês, com gráfico", default: true },
  { id: "invoices", label: "Faturas dos cartões", default: true },
  { id: "budget", label: "Resumo do orçamento", default: true },
  { id: "transactions", label: "Transações do mês", default: true },
  { id: "mapa", label: "Método MAPA", default: false },
  { id: "pending", label: "Lançamentos pendentes", default: true },
  { id: "accounts", label: "Minhas contas", default: true },
  { id: "frequency", label: "Frequência de gastos", default: false },
  { id: "favorites", label: "Favoritos", default: false },
  { id: "events", label: "Calendário de eventos", default: false },
  { id: "balances", label: "Balanço trimestral e semestral", default: false },
  { id: "insight", label: "Percepções sobre a economia do mês", default: false },
] as const;

export type HomeSection = (typeof HOME_SECTIONS)[number]["id"];

export const homeCookieName = (userId: string) => `home_${userId}`;

/** Seções criadas depois (por versão): aparecem para quem salvou a escolha antes delas existirem. */
const ADDED: Record<string, HomeSection[]> = { v2: ["invoices", "budget"], v3: ["pending", "accounts"] };
const VERSIONS = Object.keys(ADDED);
export const HOME_VERSION = VERSIONS[VERSIONS.length - 1];

/** Cookie ausente = padrão; vazio = tudo oculto. */
export function parseHomeSections(value: string | undefined): Set<HomeSection> {
  const chosen = value?.split(".");
  if (value) {
    const saved = VERSIONS.findIndex((v) => chosen!.includes(v));
    for (const version of VERSIONS.slice(saved + 1)) chosen!.push(...ADDED[version]);
  }
  return new Set(HOME_SECTIONS.filter((s) => (chosen ? chosen.includes(s.id) : s.default)).map((s) => s.id));
}
