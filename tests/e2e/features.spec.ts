import { test, expect } from '@playwright/test';
import { collectConsoleErrors, createAccount, expectNoConsoleErrors, registerAndLogin } from './helpers';

test.describe('Funcionalidades mapeadas', () => {
  test('KPIs, planejamento, relatório e exclusão de transação', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await createAccount(page, { name: 'Conta Fluxo', balance: '1000' });

    await page.goto('/transactions');
    await page.getByTestId('tx-new').click();
    await page.getByTestId('tx-description').fill('Feira');
    await page.getByTestId('tx-account').selectOption({ index: 1 });
    await page.getByTestId('tx-amount').fill('150');
    await page.getByTestId('tx-save').click();
    await expect(page.getByTestId('tx-row')).toHaveCount(1);

    await page.goto('/dashboard');
    await expect(page.getByTestId('kpi-expense')).toContainText(/150,00/);
    await page.getByRole('link', { name: 'Anual' }).click();
    await expect(page).toHaveURL(/view=year/);

    await page.goto('/planning');
    const form = page.getByTestId('plan-form');
    await form.getByLabel('Gastos').fill('100');
    await form.getByRole('button', { name: 'Salvar planejamento' }).click();
    await expect(page.getByTestId('plan-expenseTarget')).toContainText('150%');
    await expect(page.getByTestId('plan-expenseTarget')).toContainText('Limite de gastos ultrapassado');

    await page.goto('/reports');
    await expect(page.getByTestId('report-category')).toContainText('Sem categoria');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    expect((await download).suggestedFilename()).toMatch(/^extrato-\d{4}-\d{2}\.csv$/);

    await page.goto('/transactions');
    await page.getByRole('button', { name: 'Excluir Feira' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByTestId('tx-empty')).toBeVisible();
    await page.goto('/accounts');
    await expect(page.getByTestId('account-item')).toContainText(/1\.000,00/);
    expectNoConsoleErrors(errors);
  });

  test('bens e dívidas, categorias, perfil e meta mensal', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);

    await page.goto('/wealth');
    const wealth = page.getByTestId('wealth-form');
    await wealth.getByLabel('Nome').fill('Apartamento');
    await wealth.getByLabel('Valor').fill('500000');
    await wealth.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.getByTestId('wealth-net')).toContainText(/500\.000,00/);
    await wealth.getByLabel('Nome').fill('Financiamento');
    await wealth.getByLabel('Tipo').selectOption('DEBT');
    await wealth.getByLabel('Valor').fill('200000');
    await wealth.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.getByTestId('wealth-net')).toContainText(/300\.000,00/);

    await page.goto('/categories');
    await expect(page.getByTestId('category-item').filter({ hasText: 'Delivery' })).toBeVisible();
    await page.getByLabel('Nome da categoria').fill('Pets');
    await page.getByRole('button', { name: 'Criar categoria' }).click();
    await page.getByRole('button', { name: 'Excluir Pets' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByTestId('category-item').filter({ hasText: 'Pets' })).toHaveCount(0);

    await page.goto('/profile');
    await page.getByLabel('CPF').fill('111.111.111-11');
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.getByText('CPF inválido')).toBeVisible();

    await page.goto('/goals');
    await page.getByTestId('goal-new').click();
    await page.getByTestId('goal-title').fill('Viagem');
    await page.getByTestId('goal-target').fill('12000');
    await page.getByTestId('goal-date').fill(`${new Date().getFullYear() + 2}-01-15`);
    await page.getByTestId('goal-save').click();
    await expect(page.getByTestId('goal-monthly')).toContainText('por mês');
    expectNoConsoleErrors(errors);
  });
});

test('o CSS é compilado e aplicado', async ({ page }) => {
  await page.goto('/login');
  // Sem o Tailwind compilado, o botão fica com o fundo padrão do navegador.
  await expect(page.getByTestId('login-submit')).toHaveCSS('border-radius', /^(?!0px)\d+px$/);
});
