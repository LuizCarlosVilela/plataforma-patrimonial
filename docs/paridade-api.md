# Contrato do back-end (paridade com o Mobills)

Valores em `number` (reais). Meses `"YYYY-MM"`. Datas de entrada `"YYYY-MM-DD"` (ou ISO). Use `parseMonth()` de `@/lib/finance`.

## Regras

- `ActionResult<T>` = `{ ok: true, ...T } | { ok: false, error: string }` (`error` já em português).
- Actions (`src/server/actions/*`) usam a sessão. Queries (`src/server/queries/*`) recebem `userId`: passe sempre o de `requireUser()`, em Server Component.
- Pendente não muda o saldo da conta. No cartão a compra consome o limite na hora e nasce "paga"; quem quita é a fatura.
- Pagar fatura não é despesa: baixa conta e cartão.
- Ignorados mexem no saldo e na fatura, mas ficam fora de totais, relatórios, orçamentos, tags e concierge.
- Totais `income`/`expense` incluem pendentes (detalhados em `incomePending`/`expensePending`) e seguem a data da compra, não o mês da fatura.
- Lançamentos fixos são gravados quando vencem (`applyDueRecurring(userId)`). Antes disso aparecem como previstos (`isPredicted`, pendentes, só leitura) nos totais, saldo previsto, extrato com data final, calendário e tags; nada é gravado.
- Crédito de fatura (estorno ou exclusão em fatura já paga, ou fatura negativa) abate as faturas seguintes (`credit`), nunca as anteriores; `remaining` já vem descontado.
- O saldo inicial e o ajuste da fatura de um cartão são lançamentos ignorados nos totais. Aumento entra na fatura aberta; redução quita da fatura mais antiga para a mais nova (inclusive parcelas futuras) e a sobra vira crédito na aberta.
- Editar conta: o saldo só muda pela diferença entre `balance` e `previousBalance`. Excluir conta com transferências é recusado.

## Lançamentos (`actions/transactions`)

```ts
addTransaction(input: TransactionInput): ActionResult<{ id: string; ids: string[] }>
updateTransaction(id, input: Partial<campos>, scope?: "ONE"|"FORWARD"|"ALL"): ActionResult<{ id; count }>
removeTransactionScoped(id, scope?): ActionResult<{ count }>
bulkDeleteTransactions(ids: string[]): ActionResult<{ count }>
setTransactionsPaid(ids: string[], isPaid: boolean): ActionResult<{ count; skippedCard }>   // pagar/receber
createTransaction(input): { id }      // antigo, lança erro
deleteTransaction(id, scope?): void   // antigo, lança erro
```

`TransactionInput`:

| campo | observação |
|---|---|
| `accountId`, `type` (`INCOME`/`EXPENSE`/`TRANSFER`), `amount`, `description`, `date` | obrigatórios |
| `transferAccountId` | obrigatório em `TRANSFER`; cartão não transfere nem recebe |
| `categoryId`, `notes` | `null` limpa (na edição, ausente mantém) |
| `isPaid` (padrão `true`), `isIgnored`, `tagIds` | |
| `invoiceMonth` | só cartão; padrão pela data |
| `repeatMonthly`, `repeatCreatesPaid` | despesa/receita fixa; só na criação |
| `installments: { count: 2..360, period?: "WEEKLY"\|"MONTHLY"\|"YEARLY", amountMode?: "TOTAL"\|"EACH" }` | `TOTAL` (padrão) divide `amount`; só na criação |

Na edição, `FORWARD`/`ALL` aplica conta, categoria, descrição, valor, observação, ignorar e tags às parcelas (data, pago e fatura são de cada uma); em lançamento fixo vale para as ocorrências existentes e atualiza a repetição. Excluir um lançamento fixo com `FORWARD`/`ALL` encerra a repetição; com `ONE`, não.

A UI deve filtrar categorias por `kind` (`null` vale para os dois) e esconder arquivadas; o back não recusa tipo divergente.

## Fatura (`actions/invoices`, `queries/invoices`)

```ts
payInvoice({ cardId, month, accountId?, amount?, paidAt? }): ActionResult<{ paymentId; amount }>  // padrão: conta do cartão e o que falta
undoInvoicePayment(paymentId): ActionResult<{ amount }>

getCardsOverview(userId): { cards: (Card & { current: InvoiceSummary; pending: InvoiceSummary[] })[], totalUsed, totalAvailable, totalOpen, totalClosed }
getInvoice(userId, cardId, month?): { card, invoice: InvoiceSummary, items[], payments[{ id, month, amount, paidAt, accountName }] } | null
getInvoiceHistory(userId, cardId): { card, invoices: InvoiceSummary[] } | null
```

`Card` = `{ id, name, brand, bankName, color, closingDay, dueDay, paymentAccountId, archived, limit, used, available, usedPercent }`.
`InvoiceSummary` = `{ month, total, paid, credit, remaining, status: "OPEN"|"CLOSED"|"OVERDUE"|"PAID", closingDate, dueDate, period }`.
`getInvoice` devolve também `predicted`: fixas que ainda vão cair na fatura (fora do valor a pagar).

## Extrato, início, relatórios

```ts
getTransactions({ userId, type?, accountId?, categoryId?, tagId?, isPaid?, q?, from?, to?, page?, pageSize? })
  // itens: + categoryId, transferAccount, isPaid, isIgnored, invoiceMonth, installmentGroupId/Number/Total, recurringRuleId, tags
getMonthSummary(userId, month): { currentBalance, predictedBalance, income, expense, investment, balance, incomePending, expensePending, spent }
getHomeSummary(userId, month): getMonthSummary + { accounts[{ ..., currentBalance, predictedBalance }], expenseByCategory, incomeByCategory, cards, budget: { overall, items } }
getAccountBalances(userId, month): { accounts, currentBalance, predictedBalance }
getCategoryReport(userId, month): { expense: CategoryTotal[], income: CategoryTotal[] }   // { id, name, color, icon, total, percent }
getMonthlySeries(userId, month, count = 6)   // linha/barras
getPerformance(userId, month): { current, previous, savedPercent, balanceDifference, biggestExpense }
getCalendar(userId, month, { onlyPending? }): [{ date, income, expense, pendingCount, items }]
getTags(userId, month?): [{ id, name, color, count, income, expense }]
```

Estão em `queries/home`, menos `getTransactions` (`queries/transactions`). `spent` = despesas + investimentos.

## Orçamentos e tags

```ts
// queries/budgets
getBudgets(userId, month): { items: (Progress & { id, categoryId, parentId, name, color, icon })[], overall: Progress, summary: { income, plannedExpense, plannedBalance, savingsPercent } }
// Progress = { amount, paid, pending, total, remaining (negativo = excedido), percentPaid, percentPlanned }
// actions/budgets
saveBudget({ categoryId, month, amount }): ActionResult<{ id }>   // cria ou atualiza
deleteBudget(id); copyBudgets(fromMonth, toMonth): ActionResult<{ count }>
// actions/tags
createTag({ name, color? }): ActionResult<{ id }>; updateTag(id, { name, color? }); deleteTag(id)
```

## Categorias, contas, cartões

```ts
// actions/categories — formulários (prev, FormData) => FormState
createCategory   // name, parentId?, kind? ("INCOME"|"EXPENSE"|""), color? (#rrggbb), icon?
updateCategory   // id, name, kind?, color?, icon?
archiveCategory  // id, archived ("true"|"false"); inclui subcategorias
deleteCategory   // id
// actions/accounts
setAccountArchived(id, archived: boolean): { ok: true } | { ok: false, error }
listAccounts({ includeArchived? })   // AccountDTO tem `archived`
```

Categorias padrão não podem ser editadas nem arquivadas. A tela de contas consulta o banco direto: filtre ou separe `archivedAt`.

## Importar e exportar

- `actions/imports`: `previewStatement(form)` e `importStatement(form)` com `file` (OFX/CSV até 800 KB e 1000 lançamentos), `accountId`, `invert` e, na confirmação, `rows` (posições escolhidas). `Transaction.externalId` = `conta:hash`, então a duplicata é por conta.
- Exportar: `/reports/export` (filtros `from`, `to`, `accountId`, `categoryId`, `type`, `status`), CSV em `/reports/export/csv` e página para PDF em `/reports/print`.

## Testes

`npm run test:unit` (regras puras) e `DATABASE_URL=<banco local descartável> npm run test:db` (fluxos de dinheiro).
