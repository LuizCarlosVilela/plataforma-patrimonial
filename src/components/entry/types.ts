export interface EntryAccount {
  id: string;
  name: string;
  type: string;
  closingDay: number | null;
  dueDay: number | null;
}

export interface EntryCategory {
  id: string;
  name: string;
  parentId: string | null;
  kind: "INCOME" | "EXPENSE" | null;
}

export interface EntryTag {
  id: string;
  name: string;
  color: string | null;
}

export interface EntryData {
  accounts: EntryAccount[];
  categories: EntryCategory[];
  tags: EntryTag[];
  favorites: EntryFavorite[];
}

export interface EntryFavorite {
  id: string;
  kind: EntryKind;
  description: string;
  amount: number;
  accountId: string;
  accountName: string;
  destinationId: string | null;
  categoryId: string | null;
  tagIds: string[];
  notes: string | null;
  isIgnored: boolean;
}

export type EntryKind = "EXPENSE" | "INCOME" | "CARD" | "TRANSFER";

export interface EntryPreset {
  accountId?: string;
  invoiceMonth?: string;
  /** Favorito que preenche o formulário. */
  favorite?: EntryFavorite;
}
