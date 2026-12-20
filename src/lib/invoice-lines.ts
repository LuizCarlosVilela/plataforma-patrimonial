/** Cookie da preferência "agrupar compras no cartão". */
export const GROUP_COOKIE = "group_card";

type StatementTx = {
  id: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  date: string;
  invoiceMonth: string | null;
  isIgnored: boolean;
  account: { id: string; name: string; type: string };
};

export type StatementLine<T> =
  | { kind: "tx"; key: string; date: string; tx: T }
  | {
      kind: "invoice";
      key: string;
      /** Data da compra mais recente: é onde a linha aparece no extrato. */
      date: string;
      cardId: string;
      cardName: string;
      month: string | null;
      /** Compras menos estornos (ignorados fora); negativo quando há só crédito. */
      total: number;
      items: T[];
    };

/** Junta as compras de cartão numa linha por cartão e fatura, mantendo a ordem da lista. */
export function groupByInvoice<T extends StatementTx>(items: T[]): StatementLine<T>[] {
  const lines: StatementLine<T>[] = [];
  const invoices = new Map<string, Extract<StatementLine<T>, { kind: "invoice" }>>();
  for (const tx of items) {
    if (tx.account.type !== "CREDIT_CARD" || tx.type === "TRANSFER") {
      lines.push({ kind: "tx", key: tx.id, date: tx.date, tx });
      continue;
    }
    const key = `${tx.account.id}:${tx.invoiceMonth ?? ""}`;
    let line = invoices.get(key);
    if (!line) {
      line = { kind: "invoice", key, date: tx.date, cardId: tx.account.id, cardName: tx.account.name, month: tx.invoiceMonth, total: 0, items: [] };
      invoices.set(key, line);
      lines.push(line);
    }
    line.items.push(tx);
    if (!tx.isIgnored) {
      line.total = (Math.round(line.total * 100) + Math.round(tx.amount * 100) * (tx.type === "EXPENSE" ? 1 : -1)) / 100;
    }
  }
  return lines;
}
