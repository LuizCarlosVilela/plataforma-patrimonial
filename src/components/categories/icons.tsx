import {
  Book, Briefcase, Car, Coffee, Dumbbell, Gamepad2, Gift, GraduationCap, HeartPulse, Home, PawPrint, Plane,
  ShoppingCart, Shirt, Smartphone, Tag, TrendingUp, Utensils, Wallet, Wrench,
} from "lucide-react";

export const CATEGORY_ICONS = {
  Tag: { icon: Tag, label: "Etiqueta" },
  Utensils: { icon: Utensils, label: "Alimentação" },
  Home: { icon: Home, label: "Casa" },
  Car: { icon: Car, label: "Carro" },
  HeartPulse: { icon: HeartPulse, label: "Saúde" },
  Gamepad2: { icon: Gamepad2, label: "Lazer" },
  Wallet: { icon: Wallet, label: "Carteira" },
  TrendingUp: { icon: TrendingUp, label: "Investimento" },
  ShoppingCart: { icon: ShoppingCart, label: "Compras" },
  Shirt: { icon: Shirt, label: "Roupas" },
  GraduationCap: { icon: GraduationCap, label: "Educação" },
  Book: { icon: Book, label: "Livros" },
  Plane: { icon: Plane, label: "Viagem" },
  PawPrint: { icon: PawPrint, label: "Animais" },
  Gift: { icon: Gift, label: "Presentes" },
  Briefcase: { icon: Briefcase, label: "Trabalho" },
  Dumbbell: { icon: Dumbbell, label: "Esporte" },
  Coffee: { icon: Coffee, label: "Café" },
  Smartphone: { icon: Smartphone, label: "Telefone" },
  Wrench: { icon: Wrench, label: "Serviços" },
};

export function CategoryIcon({ name, color }: { name: string | null; color: string | null }) {
  const Icon = (CATEGORY_ICONS[name as keyof typeof CATEGORY_ICONS] ?? CATEGORY_ICONS.Tag).icon;
  return (
    <span className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center" style={{ backgroundColor: color ?? "#55555c", color: "#16171b" }}>
      <Icon className="w-4 h-4" />
    </span>
  );
}
