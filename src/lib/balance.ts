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
  txs: { type: BalanceTxType; amount: number; isPaid: boolean; transfer?: "IN" | "OUT" }[]
): number {
  // Cartão já inclui tudo em currentBalance.
  if (accountType === "CREDIT_CARD") return currentBalance;
  const cents = txs
    .filter((tx) => !tx.isPaid)
    .reduce((sum, tx) => {
      const delta = tx.transfer ? (tx.transfer === "IN" ? tx.amount : -tx.amount) : balanceDelta(accountType, tx.type, tx.amount);
      return sum + Math.round(delta * 100);
    }, Math.round(currentBalance * 100));
  return cents / 100;
}

export interface LedgerRow {
  accountId: string;
  accountType: string;
  transferAccountId: string | null;
  type: BalanceTxType;
  amount: number;
  isPaid: boolean;
}

/** Variações de saldo que um lançamento aplicou. Transferência sem destino não mexe em nada. */
export function accountEffects(row: LedgerRow): [accountId: string, delta: number][] {
  if (row.type !== "TRANSFER") return [[row.accountId, appliedDelta(row.accountType, row.type, row.amount, row.isPaid)]];
  if (!row.transferAccountId || !row.isPaid) return [];
  return [
    [row.accountId, -row.amount],
    [row.transferAccountId, row.amount],
  ];
}

/** Ajuste líquido por conta ao trocar os lançamentos `before` pelos `after` (criar, editar, excluir). */
export function netDeltas(before: LedgerRow[], after: LedgerRow[]): Map<string, number> {
  const cents = new Map<string, number>();
  const add = (rows: LedgerRow[], sign: number) => {
    for (const row of rows) {
      for (const [id, delta] of accountEffects(row)) cents.set(id, (cents.get(id) ?? 0) + sign * Math.round(delta * 100));
    }
  };
  add(before, -1);
  add(after, 1);
  return new Map([...cents].filter(([, v]) => v !== 0).map(([id, v]) => [id, v / 100]));
}
