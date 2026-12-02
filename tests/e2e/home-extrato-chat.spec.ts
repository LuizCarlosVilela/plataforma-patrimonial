import { test, expect } from '@playwright/test';
import { createAccount, registerAndLogin } from './helpers';

test('extrato mostra o mês atual e permite ver outros', async ({ page }) => {
  await registerAndLogin(page);
  await createAccount(page, { name: 'Conta Mês' });
  await page.goto('/transactions');
  await page.getByTestId('tx-new').click();
  await page.getByTestId('tx-description').fill('Compra antiga');
  await page.getByTestId('tx-account').selectOption({ index: 1 });
  await page.getByTestId('tx-amount').fill('10');
  await page.getByTestId('tx-date').fill('2025-03-15');
  await page.getByTestId('tx-save').click();
  await expect(page.getByTestId('tx-description')).toHaveCount(0);

  await page.goto('/transactions');
  await expect(page.getByTestId('month-label')).toBeVisible();
  await expect(page.getByTestId('tx-row')).toHaveCount(0);
  await page.goto('/transactions?month=2025-03');
  await expect(page.getByTestId('tx-row')).toHaveCount(1);
  await page.getByRole('link', { name: 'Próximo mês' }).click();
  await expect(page.getByTestId('tx-row')).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver todos os períodos' }).click();
  await expect(page.getByTestId('tx-row')).toHaveCount(1);
});

test('perfil escolhe o que aparece no início', async ({ page }) => {
  await registerAndLogin(page);
  await expect(page.getByText(/Método MAPA/)).toHaveCount(0);
  await page.goto('/profile');
  const form = page.getByTestId('home-form');
  await form.getByLabel('Método MAPA').check();
  await form.getByLabel('Patrimônio líquido').uncheck();
  await form.getByRole('button', { name: 'Salvar tela inicial' }).click();
  await expect(page.getByText('Tela inicial atualizada')).toBeVisible();
  await expect(form.getByLabel('Método MAPA')).toBeChecked();
  await expect(form.getByLabel('Patrimônio líquido')).not.toBeChecked();
  await page.goto('/dashboard');
  await expect(page.getByText(/Método MAPA/)).toBeVisible();
  await expect(page.getByTestId('net-worth')).toHaveCount(0);
});

test('chat mantém o campo de mensagem visível no celular', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 640 });
  await registerAndLogin(page);
  await page.goto('/concierge');
  await expect(page.getByTestId('chat-input')).toBeInViewport({ ratio: 1 });
  const input = (await page.getByTestId('chat-input').boundingBox())!;
  const nav = (await page.locator('nav.fixed').boundingBox())!;
  expect(input.y + input.height).toBeLessThanOrEqual(nav.y);
});
