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

/**
 * O que a transação já mudou em currentBalance: pendente não muda nada.
 * No cartão a compra consome o limite na hora, paga ou não.
 */
export function appliedDelta(accountType: string, txType: BalanceTxType, amount: number, isPaid: boolean): number {
  if (!isPaid && accountType !== "CREDIT_CARD") return 0;
  return balanceDelta(accountType, txType, amount);
}

/** Saldo previsto: saldo atual mais os pendentes informados (filtrados pelo período). */
export function predictedBalance(
  accountType: string,
  currentBalance: number,
  txs: { type: BalanceTxType; amount: number; isPaid: boolean }[]
): number {
  // Cartão já inclui tudo em currentBalance.
  if (accountType === "CREDIT_CARD") return currentBalance;
  const cents = txs
    .filter((tx) => !tx.isPaid)
    .reduce((sum, tx) => sum + Math.round(balanceDelta(accountType, tx.type, tx.amount) * 100), Math.round(currentBalance * 100));
  return cents / 100;
}
