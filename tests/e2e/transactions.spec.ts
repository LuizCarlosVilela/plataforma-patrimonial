import { test, expect } from '@playwright/test';
import { collectConsoleErrors, createAccount, expectNoConsoleErrors, registerAndLogin } from './helpers';

async function addTx(page: import('@playwright/test').Page, description: string, amount: string): Promise<void> {
  await page.goto('/transactions');
  await page.getByTestId('tx-new').click();
  await page.getByTestId('tx-description').fill(description);
  await page.getByTestId('tx-account').selectOption({ index: 1 });
  await page.getByTestId('tx-amount').fill(amount);
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('tx-row').filter({ hasText: description }).first()).toBeVisible();
}

test.describe('Transações', () => {
  test('cria e filtra por texto/tipo', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await createAccount(page, { name: 'Conta Tx' });

    const d1 = `Mercado ${Date.now()}`;
    await addTx(page, d1, '50');
    await addTx(page, `Farmácia ${Date.now()}`, '30');

    await page.goto(`/transactions?q=${encodeURIComponent('Mercado')}`);
    await expect(page.getByTestId('tx-row').filter({ hasText: d1 })).toBeVisible();
    await expect(page.getByTestId('tx-row').filter({ hasText: 'Farmácia' })).toHaveCount(0);

    // Filtro por tipo via UI: não deve quebrar a página
    await page.goto('/transactions');
    await page.getByTestId('tx-filter-type').selectOption({ index: 1 });
    await expect(page.getByTestId('tx-filter-type')).toBeVisible();
    expectNoConsoleErrors(errors);
  });

  test('pagina com 20 por página', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await createAccount(page, { name: 'Conta Paginação' });

    for (let i = 1; i <= 21; i += 1) {
      await addTx(page, `Paginação ${String(i).padStart(2, '0')}`, '10');
    }

    await page.goto('/transactions');
    await expect(page.getByTestId('tx-row')).toHaveCount(20);
    await page.getByTestId('tx-next').click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('tx-row')).toHaveCount(1);
    await page.getByTestId('tx-prev').click();
    await expect(page.getByTestId('tx-row')).toHaveCount(20);
    expectNoConsoleErrors(errors);
  });
});
