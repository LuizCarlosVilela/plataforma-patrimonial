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

test('campos de valor aplicam máscara de reais e gravam o número certo', async ({ page }) => {
  await registerAndLogin(page);
  await page.goto('/accounts');
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill('Máscara');
  const balance = page.getByTestId('account-balance');
  await balance.clear();
  await balance.pressSequentially('1234567,5');
  await expect(balance).toHaveValue('1.234.567,5');
  await balance.blur();
  await expect(balance).toHaveValue('1.234.567,50');
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item')).toContainText(/1\.234\.567,50/);

  await page.goto('/wealth');
  const wealth = page.getByTestId('wealth-form');
  await wealth.getByLabel('Nome').fill('Carro');
  await wealth.getByLabel('Valor').pressSequentially('45000,90');
  await wealth.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText(/45\.000,90/).first()).toBeVisible();
  // o campo esvazia junto com o restante do formulário
  await expect(wealth.getByLabel('Valor')).toHaveValue('');
});
