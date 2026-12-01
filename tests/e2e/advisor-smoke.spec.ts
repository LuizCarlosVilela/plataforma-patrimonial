import { test, expect } from '@playwright/test';
import { ADVISOR, collectConsoleErrors, expectNoConsoleErrors, loginViaUI } from './helpers';

test.describe('Advisor (smoke)', () => {
  test('consultor abre / e /clients sem erro', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await loginViaUI(page, ADVISOR.email, ADVISOR.password);
    await expect(page).toHaveURL(/\/$/);

    const home = await page.goto('/');
    expect(home?.status()).toBeLessThan(400);
    await expect(page.locator('body')).not.toContainText(/application error|404/i);

    const clients = await page.goto('/clients');
    expect(clients?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/clients/);
    await expect(page.locator('body')).not.toContainText(/application error|404/i);
    expectNoConsoleErrors(errors);
  });
});
