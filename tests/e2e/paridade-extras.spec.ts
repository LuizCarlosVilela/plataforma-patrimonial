import { test, expect, type Page } from '@playwright/test';
import { createAccount, registerAndLogin } from './helpers';

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

async function newEntry(page: Page, kind: 'EXPENSE' | 'CARD', description: string, amount: string, account: string) {
  await page.locator('[data-testid="global-new"]:visible').click();
  await page.getByTestId(`new-${kind}`).click();
  await page.getByTestId('tx-amount').fill(amount);
  await page.getByTestId('tx-description').fill(description);
  await page.getByTestId('tx-account').selectOption({ label: account });
}

async function save(page: Page) {
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('tx-description')).toHaveCount(0);
}

test('favorito, blocos da tela inicial e edição pelo calendário', async ({ page }) => {
  test.setTimeout(90_000);
  await registerAndLogin(page);
  await createAccount(page, { name: 'Corrente' });
  await newEntry(page, 'EXPENSE', 'Aluguel', '500', 'Corrente');
  await page.getByTestId('tx-paid').uncheck();
  await page.getByTestId('tx-favorite').check();
  await save(page);

  await page.goto('/profile');
  const form = page.getByTestId('home-form');
  await expect(form.getByLabel('Lançamentos pendentes')).toBeChecked();
  await expect(form.getByLabel('Minhas contas')).toBeChecked();
  for (const name of ['Favoritos', 'Frequência de gastos', 'Calendário de eventos', 'Balanço trimestral e semestral', 'Percepções sobre a economia do mês']) {
    await expect(form.getByLabel(name)).not.toBeChecked();
    await form.getByLabel(name).check();
  }
  await form.getByRole('button', { name: 'Salvar tela inicial' }).click();
  await expect(page.getByText('Tela inicial atualizada')).toBeVisible();

  await page.goto('/dashboard');
  for (const id of ['accounts', 'pending', 'favorites', 'frequency', 'events', 'balances', 'insight']) {
    await expect(page.getByTestId(`home-${id}`)).toBeVisible();
  }
  await expect(page.getByTestId('home-pending')).toContainText('Aluguel');
  await page.getByTestId('home-favorite').getByRole('button').first().click();
  await expect(page.getByTestId('tx-description')).toHaveValue('Aluguel');
  await expect(page.getByTestId('tx-amount')).toHaveValue('500,00');
  await page.keyboard.press('Escape');

  await page.goto(`/calendar?day=${today}`);
  await page.getByRole('button', { name: 'Editar Aluguel' }).click();
  await page.getByTestId('tx-amount').fill('550');
  await save(page);
  await expect(page.getByTestId('calendar-day')).toContainText('550,00');
});

test('extrato agrupa compras do cartão e relatório filtra por conta', async ({ page }) => {
  test.setTimeout(90_000);
  await registerAndLogin(page);
  await createAccount(page, { name: 'Corrente' });
  await page.goto('/accounts');
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill('Visa');
  await page.getByTestId('account-type').selectOption('CREDIT_CARD');
  await page.getByTestId('card-limit').fill('5000');
  await page.getByTestId('card-closing-day').fill('10');
  await page.getByTestId('card-due-day').fill('17');
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item').filter({ hasText: 'Visa' })).toBeVisible();

  await newEntry(page, 'CARD', 'Livro', '40', 'Visa');
  await save(page);
  await newEntry(page, 'CARD', 'Jogo', '60', 'Visa');
  await save(page);
  await newEntry(page, 'EXPENSE', 'Feira', '25', 'Corrente');
  await save(page);

  await page.goto('/transactions');
  await expect(page.getByTestId('tx-row')).toHaveCount(3);
  await page.getByTestId('tx-group-card').check();
  const group = page.getByTestId('tx-invoice-group');
  await expect(group).toContainText('Fatura Visa');
  await expect(group).toContainText('100,00');
  await expect(page.getByTestId('tx-row')).toHaveCount(1);
  await group.getByRole('button').click();
  await expect(page.getByTestId('tx-row')).toHaveCount(3);

  await page.goto('/reports');
  await page.getByTestId('report-filter').click();
  await page.getByLabel('Filtrar por conta').selectOption({ label: 'Corrente' });
  await page.getByRole('button', { name: 'Aplicar filtro' }).click();
  await expect(page.getByTestId('report-category')).toContainText('25,00');
});

test('categorias: salvar e criar outra, buscar e reordenar; modelo de meta preenche valor e prazo', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/categories');
  const name = page.getByLabel('Nome da categoria');
  for (const value of ['Zebra', 'Yoga']) {
    await name.fill(value);
    await page.getByRole('button', { name: 'Salvar e criar outra' }).click();
    await expect(name).toHaveValue('');
  }
  const search = page.getByLabel('Buscar categoria');
  await search.fill('zeb');
  await expect(page.getByTestId('category-item')).toHaveCount(1);
  await search.fill('');
  // Sem ordem escolhida é alfabética: Zebra é a última. Subindo, passa à frente de Yoga.
  const rows = page.getByTestId('category-item');
  await expect(rows.last()).toContainText('Zebra');
  await page.getByRole('button', { name: 'Subir Zebra' }).click();
  await expect(rows.last()).toContainText('Yoga');

  await page.goto('/goals');
  await page.getByTestId('goal-new').click();
  await page.getByRole('button', { name: 'Carro' }).click();
  await expect(page.getByTestId('goal-target')).toHaveValue('50.000,00');
  await expect(page.getByTestId('goal-date')).not.toHaveValue('');
});
