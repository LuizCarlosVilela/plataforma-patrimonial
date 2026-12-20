import { test, expect, type Page } from '@playwright/test';
import { collectConsoleErrors, createAccount, expectNoConsoleErrors, registerAndLogin } from './helpers';

const brl = (value: string) => new RegExp(`R\\$\\s*${value.replace(/\./g, '\\.')}`);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

async function openNew(page: Page, kind: 'EXPENSE' | 'INCOME' | 'CARD' | 'TRANSFER') {
  await page.locator('[data-testid="global-new"]:visible').click();
  await page.getByTestId(`new-${kind}`).click();
}

async function fill(page: Page, description: string, amount: string, account: string) {
  await page.getByTestId('tx-amount').fill(amount);
  await page.getByTestId('tx-description').fill(description);
  await page.getByTestId('tx-account').selectOption({ label: account });
}

const row = (page: Page, text: string) => page.getByTestId('tx-row').filter({ hasText: text });

test('botão + lança pendente, transferência e parcelas; paga, edita e exclui em lote', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectConsoleErrors(page);
  await registerAndLogin(page);
  await createAccount(page, { name: 'Corrente', balance: '1000' });
  await createAccount(page, { name: 'Poupança', balance: '0' });
  await page.goto('/transactions');

  // Validação e "salvar e criar nova"
  await openNew(page, 'EXPENSE');
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('tx-error')).toContainText('valor');
  await fill(page, 'Luz', '100', 'Corrente');
  await page.getByTestId('tx-paid').uncheck();
  await page.getByTestId('tx-save-new').click();
  await expect(page.getByTestId('tx-description')).toHaveValue('');
  await page.getByTestId('tx-kind-TRANSFER').click();
  await expect(page.getByTestId('tx-paid')).toBeChecked();
  await fill(page, 'Reserva', '200', 'Corrente');
  await page.getByTestId('tx-destination').selectOption({ label: 'Poupança' });
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('tx-description')).toHaveCount(0);

  await expect(page.getByTestId('summary-current')).toContainText(brl('1.000,00'));
  await expect(page.getByTestId('summary-predicted')).toContainText(brl('900,00'));
  await expect(row(page, 'Luz')).toContainText('Pendente');
  await row(page, 'Luz').getByTestId('tx-status').click();
  await expect(row(page, 'Luz')).toContainText('Paga');
  await expect(page.getByTestId('summary-current')).toContainText(brl('900,00'));

  // Edição
  await page.getByRole('button', { name: 'Editar Luz' }).click();
  await page.getByTestId('tx-amount').fill('150');
  await page.getByTestId('tx-save').click();
  await expect(row(page, 'Luz')).toContainText(brl('150,00'));

  // Parcelas
  await openNew(page, 'EXPENSE');
  await fill(page, 'Curso', '300', 'Corrente');
  await page.getByTestId('tx-split').check();
  await page.getByTestId('tx-count').fill('3');
  await page.getByTestId('tx-save').click();
  await expect(row(page, 'Curso').getByTestId('tx-installment')).toHaveText('1/3');
  await expect(row(page, 'Curso')).toContainText(brl('100,00'));
  await page.getByRole('link', { name: 'Próximo mês' }).click();
  await expect(row(page, 'Curso').getByTestId('tx-installment')).toHaveText('2/3');
  await expect(row(page, 'Curso')).toContainText('Pendente');

  // Filtro de situação e seleção múltipla
  await page.goto('/transactions?month=all');
  const more = page.getByTestId('tx-filter-more');
  const status = page.getByTestId('tx-filter-status');
  // Repete o toque até a tela estar interativa.
  await expect(async () => {
    // o botão só existe no celular; sem limite de tempo, o clique travaria no computador
    if (!(await status.isVisible()) && (await more.isVisible())) await more.click({ timeout: 1000 });
    await expect(status).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByTestId('tx-filter-status').selectOption('0');
  await expect(page.getByTestId('tx-row')).toHaveCount(2);
  await page.getByTestId('tx-select-all').check();
  await page.getByRole('button', { name: 'Excluir selecionadas' }).click();
  await page.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await expect(page.getByTestId('tx-empty')).toBeVisible();
  expectNoConsoleErrors(errors);
});

test('cartão: compra, fatura, pagamento, estorno e arquivamento', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectConsoleErrors(page);
  await registerAndLogin(page);
  await createAccount(page, { name: 'Corrente', balance: '2000' });
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill('Roxo');
  await page.getByTestId('account-type').selectOption('CREDIT_CARD');
  await page.getByTestId('account-balance').fill('0');
  await page.getByTestId('card-limit').fill('1000');
  await page.getByTestId('card-closing-day').fill('3');
  await page.getByTestId('card-due-day').fill('10');
  await page.getByTestId('card-payment').selectOption({ label: 'Corrente' });
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item').filter({ hasText: 'Roxo' })).toBeVisible();

  await page.goto('/cards');
  await openNew(page, 'CARD');
  await fill(page, 'Tênis', '250', 'Roxo');
  await page.getByTestId('tx-save').click();
  const card = page.getByTestId('card-item').filter({ hasText: 'Roxo', visible: true });
  await expect(card.getByTestId('card-invoice-total')).toContainText(brl('250,00'));
  await expect(card).toContainText('25% de');

  await card.getByRole('link', { name: 'Ver fatura' }).click();
  await expect(page.getByTestId('invoice-total')).toContainText(brl('250,00'));
  await page.getByTestId('invoice-pay').click();
  await page.getByTestId('pay-confirm').click();
  await expect(page.getByTestId('invoice-status')).toHaveText('Paga');
  await expect(page.getByTestId('invoice-history')).toHaveCount(1);
  await page.goto('/accounts');
  await expect(page.getByTestId('accounts-current')).toContainText(brl('1.750,00'));

  await page.goBack();
  await page.reload();
  await page.getByTestId('invoice-undo').click();
  await page.getByTestId('invoice-undo').click();
  await expect(page.getByTestId('invoice-payment')).toHaveCount(0);

  await page.goto('/cards');
  await page.getByRole('button', { name: 'Arquivar Roxo' }).click();
  await expect(page.getByTestId('card-item')).toHaveCount(0);
  await expect(page.getByTestId('card-archived')).toHaveCount(1);
  expectNoConsoleErrors(errors);
});

test('celular 375px: categorias, tags, orçamento, painel e telas novas sem rolagem lateral', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectConsoleErrors(page);
  await page.setViewportSize({ width: 375, height: 800 });
  await registerAndLogin(page);
  await createAccount(page, { name: 'Corrente', balance: '500' });

  await page.goto('/categories?tab=income');
  await page.getByLabel('Nome da categoria').fill('Freelance');
  await page.getByRole('button', { name: 'Criar categoria' }).click();
  await expect(page.getByTestId('category-item').filter({ hasText: 'Freelance' })).toBeVisible();
  await page.getByRole('button', { name: 'Arquivar Freelance' }).click();
  await expect(page.getByTestId('category-item').filter({ hasText: 'Freelance' })).toHaveCount(0);
  await page.goto('/categories?tab=archived');
  await expect(page.getByTestId('category-item').filter({ hasText: 'Freelance' })).toBeVisible();

  await page.goto('/tags');
  await page.getByLabel('Nome da tag').fill('Viagem');
  await page.getByRole('button', { name: 'Criar tag' }).click();
  await expect(page.getByTestId('tag-item')).toContainText('Viagem');

  await page.goto('/budgets');
  await page.getByLabel('Categoria do orçamento').selectOption('cat-alimentacao');
  await page.getByLabel('Valor do orçamento').fill('100');
  await page.getByRole('button', { name: 'Salvar orçamento' }).click();
  await expect(page.getByTestId('budget-item')).toContainText('Alimentação');

  await openNew(page, 'EXPENSE');
  await fill(page, 'Jantar', '120', 'Corrente');
  await page.getByTestId('tx-category').selectOption('cat-alimentacao');
  await page.getByTestId('tx-more').click();
  await page.getByRole('button', { name: 'Viagem' }).click();
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('budget-item')).toContainText(/Excedido R\$\s*20,00/);

  await page.goto('/dashboard');
  await expect(page.getByTestId('kpi-account-balance')).toContainText(brl('380,00'));
  await expect(page.getByTestId('kpi-expense')).toContainText(brl('120,00'));
  await expect(page.getByTestId('donut-expense')).toContainText('Alimentação');
  await expect(page.getByTestId('home-budget')).toContainText('Excedeu');

  await page.goto(`/calendar?day=${today}`);
  await expect(page.getByTestId('calendar-day')).toContainText('Jantar');
  await page.goto('/performance');
  await expect(page.getByTestId('performance-biggest')).toContainText('Jantar');
  await page.goto('/reports');
  await page.getByRole('link', { name: 'Barras' }).click();
  await expect(page.getByTestId('chart-bar')).toBeVisible();
  await page.getByRole('link', { name: 'Linha' }).click();
  await expect(page.getByTestId('chart-line')).toBeVisible();

  await page.goto('/goals');
  await page.getByTestId('goal-new').click();
  await page.getByRole('button', { name: 'Reserva de emergência' }).click();
  await page.getByTestId('goal-target').fill('1000');
  await page.getByTestId('goal-save').click();
  await expect(page.getByTestId('goal-item')).toContainText('Reserva de emergência');

  for (const route of ['/dashboard', '/transactions', '/accounts', '/cards', '/budgets', '/categories', '/tags', '/calendar', '/performance', '/reports', '/goals']) {
    await page.goto(route);
    const overflow = await page.locator('main').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, `rolagem lateral em ${route}`).toBeLessThanOrEqual(0);
  }
  await page.locator('[data-testid="global-new"]:visible').click();
  await page.getByTestId('new-EXPENSE').click();
  await expect(page.getByRole('dialog')).toBeInViewport();
  expectNoConsoleErrors(errors);
});

test('início no celular não rola de lado, mostra fixa prevista e o extrato descreve o período', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 812 });
  const errors = collectConsoleErrors(page);
  await registerAndLogin(page);
  await createAccount(page, { name: 'Corrente', balance: '1000' });
  await page.goto('/transactions');
  await openNew(page, 'EXPENSE');
  await fill(page, 'Aluguel', '900', 'Corrente');
  await page.getByTestId('tx-repeat').check();
  await page.getByTestId('tx-save').click();
  await expect(row(page, 'Aluguel')).toBeVisible();

  const [year, month] = today.split('-').map(Number);
  const next = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7);
  await page.goto(`/dashboard?month=${next}`);
  await expect(page.getByTestId('dashboard-tx')).toContainText('Aluguel');
  await expect(page.getByTestId('dashboard-tx')).toContainText('Prevista');
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])).toEqual([375, 375]);

  await page.goto('/transactions?from=2027-01-01');
  await expect(page.getByTestId('summary-period')).toContainText('balanço a partir de 01/01/2027,');
  await page.goto('/transactions?from=2027-01-01&to=2027-01-31');
  await expect(page.getByTestId('summary-period')).toContainText('balanço de 01/01/2027 até 31/01/2027,');
  expectNoConsoleErrors(errors);
});
