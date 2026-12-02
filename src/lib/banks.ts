export interface Bank {
  name: string;
  initials: string;
  color: string;
}

const bank = (name: string, initials: string, color: string): Bank => ({ name, initials, color });

/** Cores e iniciais usadas como ícone de cada instituição (não são os logotipos oficiais). */
export const BANKS: Bank[] = [
  bank("Banco do Brasil", "BB", "#e52d2d"), bank("Santander", "Sa", "#ec0000"), bank("Itaú", "It", "#ff7a00"),
  bank("Bradesco", "Br", "#e32632"), bank("Caixa", "CX", "#005ca9"), bank("Nubank", "Nu", "#8a09d2"),
  bank("Inter", "In", "#ff7a00"), bank("C6 Bank", "C6", "#000000"), bank("BTG Pactual", "BTG", "#003399"),
  bank("XP", "XP", "#303030"), bank("Sicoob", "Sc", "#003641"), bank("Sicredi", "Si", "#3fa110"),
  bank("Safra", "Sf", "#2a2a2a"), bank("Banco BMG", "Bm", "#ff8200"), bank("Banco Pan", "Pa", "#f58220"),
  bank("Daycoval", "Da", "#005696"), bank("Sofisa Direto", "So", "#f7941e"), bank("Original", "Or", "#00a651"),
  bank("PicPay", "Pp", "#21c25e"), bank("Mercado Pago", "MP", "#00a8e8"), bank("PagBank", "Pg", "#00c300"),
  bank("Cora", "Co", "#0066cc"), bank("RecargaPay", "Rp", "#009688"), bank("Will Bank", "Wi", "#ffeb00"),
  bank("Neon", "Ne", "#00ffcc"), bank("Next", "Nx", "#212121"), bank("iti", "it", "#ec008c"),
  bank("Meu Pag!", "Mp", "#ff8200"), bank("Solo", "So", "#6c5ce7"), bank("Kry", "Kr", "#00c853"),
  bank("Rico", "Ri", "#f2711c"), bank("NuInvest", "NuI", "#8a09d2"), bank("Clear", "Cl", "#00a89d"),
  bank("Easynvest", "Ea", "#2672ba"), bank("Voro", "Vo", "#1a237e"), bank("Nomad", "No", "#000000"),
  bank("Wise", "Wi", "#90e8e0"), bank("Avenue", "Av", "#1e3a8a"), bank("Payoneer", "Py", "#ff4000"),
  bank("PayPal", "PP", "#003087"), bank("Mobway", "Mw", "#e91e63"), bank("BMobil", "Bm", "#607d8b"),
  bank("Santander Cash", "Sc", "#ec0000"),
];

const normalize = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

export function findBank(name: string): Bank | undefined {
  const wanted = normalize(name);
  return BANKS.find((b) => normalize(b.name) === wanted);
}

/** Sem correspondência exata (campo vazio ou banco já escolhido), devolve a lista inteira. */
export function searchBanks(query: string): Bank[] {
  const wanted = normalize(query);
  if (!wanted || findBank(query)) return BANKS;
  return BANKS.filter((b) => normalize(b.name).includes(wanted));
}
