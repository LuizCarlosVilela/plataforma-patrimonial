import { test, expect } from '@playwright/test';
import { registerAndLogin } from './helpers';

test('perfil aplica máscaras de CPF e celular e as mantém após salvar', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/profile');
  // dados fictícios (CPF de teste com dígitos verificadores válidos)
  await page.getByLabel('CPF').pressSequentially('52998224725');
  await page.getByLabel('Celular').pressSequentially('11987654321');
  await expect(page.getByLabel('CPF')).toHaveValue('529.982.247-25');
  await expect(page.getByLabel('Celular')).toHaveValue('(11) 98765-4321');
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  await expect(page.getByText('Perfil atualizado')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('CPF')).toHaveValue('529.982.247-25');
  await expect(page.getByLabel('Celular')).toHaveValue('(11) 98765-4321');
});

test('conta usa a busca de bancos e mostra o ícone', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/accounts');
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill('Pessoal');
  await page.getByTestId('account-bank').fill('itau');
  await page.getByTestId('bank-option').filter({ hasText: 'Itaú' }).click();
  await expect(page.getByTestId('account-bank')).toHaveValue('Itaú');
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item').getByTestId('bank-badge')).toHaveText('It');
});
