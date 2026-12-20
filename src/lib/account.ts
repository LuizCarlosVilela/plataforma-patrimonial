import type { Account } from "@prisma/client";

export type AccountTypeValue = Account["type"];

export interface AccountDTO {
  id: string;
  name: string;
  type: AccountTypeValue;
  currentBalance: number;
  currency: string;
  isBusiness: boolean;
  creditLimit: number | null;
  closingDay: number | null;
  dueDay: number | null;
  brand: string | null;
  bankName: string | null;
  lastFourDigits: string | null;
  paymentAccountId: string | null;
  archived: boolean;
}

export function toAccountDTO(a: Account): AccountDTO {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    currentBalance: Number(a.currentBalance),
    currency: a.currency,
    isBusiness: a.isBusiness,
    creditLimit: a.creditLimit === null ? null : Number(a.creditLimit),
    closingDay: a.closingDay,
    dueDay: a.dueDay,
    brand: a.brand,
    bankName: a.bankName,
    lastFourDigits: a.lastFourDigits,
    paymentAccountId: a.paymentAccountId,
    archived: a.archivedAt !== null,
  };
}
