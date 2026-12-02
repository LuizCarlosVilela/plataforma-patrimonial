import {
  ArrowRightLeft, BarChart3, Home, Landmark, PieChart, Sparkles, Tags, Target, UserRound, Wallet,
} from "lucide-react";

export const NAV_ITEMS = [
  { name: "Dashboard", path: "/dashboard", icon: Home },
  { name: "Transações", path: "/transactions", icon: ArrowRightLeft },
  { name: "Contas", path: "/accounts", icon: Wallet },
  { name: "Metas", path: "/goals", icon: Target },
  { name: "Patrimônio", path: "/wealth", icon: Landmark },
  { name: "Planejamento", path: "/planning", icon: PieChart },
  { name: "Relatórios", path: "/reports", icon: BarChart3 },
  { name: "Categorias", path: "/categories", icon: Tags },
  { name: "Concierge", path: "/concierge", icon: Sparkles },
  { name: "Perfil", path: "/profile", icon: UserRound },
];
