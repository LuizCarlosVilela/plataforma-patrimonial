import {
  ArrowRightLeft, BarChart3, CalendarDays, CreditCard, Gauge, Hash, Home, Landmark, PieChart, PiggyBank, Sparkles, Upload, Download, Tags, Target, UserRound, Wallet,
} from "lucide-react";

export const NAV_ITEMS = [
  { name: "Dashboard", path: "/dashboard", icon: Home },
  { name: "Transações", path: "/transactions", icon: ArrowRightLeft },
  { name: "Contas", path: "/accounts", icon: Wallet },
  { name: "Cartões", path: "/cards", icon: CreditCard },
  { name: "Orçamentos", path: "/budgets", icon: PiggyBank },
  { name: "Metas", path: "/goals", icon: Target },
  { name: "Patrimônio", path: "/wealth", icon: Landmark },
  { name: "Planejamento", path: "/planning", icon: PieChart },
  { name: "Relatórios", path: "/reports", icon: BarChart3 },
  { name: "Importar", path: "/import", icon: Upload },
  { name: "Exportar", path: "/reports/export", icon: Download },
  { name: "Categorias", path: "/categories", icon: Tags },
  { name: "Tags", path: "/tags", icon: Hash },
  { name: "Calendário", path: "/calendar", icon: CalendarDays },
  { name: "Meu desempenho", path: "/performance", icon: Gauge },
  { name: "Concierge", path: "/concierge", icon: Sparkles },
  { name: "Perfil", path: "/profile", icon: UserRound },
];
