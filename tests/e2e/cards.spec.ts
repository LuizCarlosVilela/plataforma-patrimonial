import { test, expect } from '@playwright/test';
import { collectConsoleErrors, createAccount, expectNoConsoleErrors, registerAndLogin } from './helpers';

test.describe('Cartões de crédito', () => {
  test('cadastra cartão com limite, datas e conta pagadora, e edita', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await createAccount(page, { name: 'Corrente E2E', balance: '3000' });

    await page.getByTestId('account-new').click();
    await page.getByTestId('account-name').fill('Cartão E2E');
    await page.getByTestId('account-type').selectOption('CREDIT_CARD');
    await page.getByTestId('account-balance').fill('250');
    await page.getByTestId('card-limit').fill('5000');
    await page.getByTestId('card-closing-day').fill('3');
    await page.getByTestId('card-due-day').fill('10');
    await page.getByTestId('card-brand').selectOption('Visa');
    await page.getByTestId('card-last-four').fill('4321');
    await page.getByTestId('card-payment').selectOption({ label: 'Corrente E2E' });
    await page.getByTestId('account-save').click();

    const card = page.getByTestId('account-item').filter({ hasText: 'Cartão E2E' });
    await expect(card).toContainText('Visa •••• 4321');

    // Persistência após reload
    await page.reload();
    await expect(card).toContainText(/Limite: R\$\s5\.000,00/);
    await expect(card).toContainText(/Disponível: R\$\s4\.750,00/);
    await expect(card).toContainText('Fecha dia 3 · Vence dia 10');
    await expect(card).toContainText('Paga com: Corrente E2E');

    await card.getByTestId('account-edit').click();
    await page.getByTestId('card-limit').fill('8000');
    await page.getByTestId('account-save').click();
    await expect(card).toContainText(/Limite: R\$\s8\.000,00/);

    // Excluir a conta pagadora não apaga o cartão
    const checking = page.getByTestId('account-item').filter({ hasText: /^Corrente E2E/ });
    await checking.getByTestId('account-delete').click();
    await page.getByTestId('account-delete-confirm').click();
    await expect(page.getByTestId('account-item')).toHaveCount(1);
    await page.reload();
    await expect(card).toContainText('Paga com: não definida');
    expectNoConsoleErrors(errors);
  });
});
