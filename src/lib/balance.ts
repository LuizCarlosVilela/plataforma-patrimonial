export type BalanceTxType = "INCOME" | "EXPENSE" | "TRANSFER";

/**
 * Variação de currentBalance para uma transação.
 * Contas comuns: INCOME soma, EXPENSE subtrai.
 * CREDIT_CARD guarda o passivo (valor devido): EXPENSE aumenta, INCOME (pagamento/estorno) reduz.
 * TRANSFER não altera o saldo.
 */
export function balanceDelta(accountType: string, txType: BalanceTxType, amount: number): number {
  if (txType === "TRANSFER") return 0;
  const sign = txType === "INCOME" ? 1 : -1;
  return accountType === "CREDIT_CARD" ? -sign * amount : sign * amount;
}
