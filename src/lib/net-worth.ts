type Money = number | { toString(): string };

/** Ativos = contas (exceto cartão) + bens; passivos = faturas de cartão + dívidas. */
export function computeNetWorth(
  accounts: Array<{ type: string; currentBalance: Money }>,
  items: Array<{ kind: "ASSET" | "DEBT"; value: Money }>,
) {
  let assets = 0;
  let liabilities = 0;
  for (const a of accounts) {
    const balance = Number(a.currentBalance);
    if (a.type === "CREDIT_CARD") liabilities += balance;
    else assets += balance;
  }
  for (const item of items) {
    if (item.kind === "DEBT") liabilities += Number(item.value);
    else assets += Number(item.value);
  }
  return { assets, liabilities, netWorth: assets - liabilities };
}
