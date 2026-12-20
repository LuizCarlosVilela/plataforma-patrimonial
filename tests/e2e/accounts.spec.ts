import { test, expect } from '@playwright/test';
import { collectConsoleErrors, createAccount, expectNoConsoleErrors, registerAndLogin } from './helpers';

test.describe('Contas', () => {
  test('cria, lista e exclui conta com confirmação inline', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    page.on('dialog', (d) => {
      throw new Error(`window.confirm/alert não deve ser usado: ${d.message()}`);
    });
    await registerAndLogin(page);

    const name = `Conta E2E ${Date.now()}`;
    await createAccount(page, { name, balance: '1500' });
    await expect(page.getByTestId('account-item').filter({ hasText: name })).toContainText(/1\.500/);

    // Persistência após reload
    await page.reload();
    const item = page.getByTestId('account-item').filter({ hasText: name });
    await expect(item).toBeVisible();

    await item.getByTestId('account-delete').click();
    // O primeiro clique mostra o que será apagado; só o segundo exclui.
    await expect(item.getByTestId('account-delete-warning')).toBeVisible();
    await item.getByTestId('account-delete-confirm').click();
    await expect(page.getByTestId('account-item').filter({ hasText: name })).toHaveCount(0);
    expectNoConsoleErrors(errors);
  });
});
