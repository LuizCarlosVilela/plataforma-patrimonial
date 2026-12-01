import { test, expect } from '@playwright/test';
import {
  collectConsoleErrors,
  expectNoConsoleErrors,
  loginViaUI,
  logout,
  registerViaUI,
  uniqueUser,
} from './helpers';

test('fluxo completo: register -> login -> conta -> transação -> meta -> concierge -> dashboard -> logout', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = collectConsoleErrors(page);
  const user = uniqueUser('flow');

  await registerViaUI(page, user);
  await loginViaUI(page, user.email, user.password);
  await expect(page).toHaveURL(/\/dashboard/);

  // Conta
  const accName = `Conta Fluxo ${Date.now()}`;
  await page.goto('/accounts');
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill(accName);
  await page.getByTestId('account-balance').fill('2000');
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item').filter({ hasText: accName })).toBeVisible();

  // Transação
  const desc = `Compra Fluxo ${Date.now()}`;
  await page.goto('/transactions');
  await page.getByTestId('tx-new').click();
  await page.getByTestId('tx-description').fill(desc);
  await page.getByTestId('tx-account').selectOption({ index: 1 });
  await page.getByTestId('tx-amount').fill('120');
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('tx-row').filter({ hasText: desc })).toBeVisible();

  // Meta
  const goal = `Meta Fluxo ${Date.now()}`;
  await page.goto('/goals');
  await page.getByTestId('goal-new').click();
  await page.getByTestId('goal-title').fill(goal);
  await page.getByTestId('goal-target').fill('5000');
  await page.getByTestId('goal-save').click();
  await expect(page.getByTestId('goal-item').filter({ hasText: goal })).toBeVisible();

  // Concierge
  await page.goto('/concierge');
  await page.getByTestId('chat-input').fill('Como estão minhas metas?');
  await page.getByTestId('chat-send').click();
  await expect(page.getByTestId('chat-message')).toHaveCount(2, { timeout: 60_000 });

  // Dashboard
  await page.goto('/dashboard');
  await expect(page.getByTestId('net-worth')).toBeVisible();

  await logout(page);
  expectNoConsoleErrors(errors);
});
