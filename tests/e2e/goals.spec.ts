import { test, expect } from '@playwright/test';
import { collectConsoleErrors, expectNoConsoleErrors, registerAndLogin } from './helpers';

test.describe('Metas', () => {
  test('cria meta e mantém após reload', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await page.goto('/goals');

    const title = `Meta E2E ${Date.now()}`;
    await page.getByTestId('goal-new').click();
    await page.getByTestId('goal-title').fill(title);
    await page.getByTestId('goal-target').fill('10000');
    await page.getByTestId('goal-save').click();

    const item = page.getByTestId('goal-item').filter({ hasText: title });
    await expect(item).toBeVisible();
    await expect(item).toContainText(/10\.000/);

    await page.reload();
    await expect(page.getByTestId('goal-item').filter({ hasText: title })).toBeVisible();
    expectNoConsoleErrors(errors);
  });
});
