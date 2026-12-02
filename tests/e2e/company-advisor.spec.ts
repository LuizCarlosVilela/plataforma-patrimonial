import { test, expect } from '@playwright/test';
import { ADVISOR, loginViaUI, logout, registerAndLogin, uniqueUser } from './helpers';

test('cliente cadastra a empresa, autoriza o consultor e remove o acesso', async ({ page }) => {
  const user = await registerAndLogin(page, uniqueUser('pj'));

  await page.goto('/profile');
  const company = page.getByTestId('company-form');
  await company.getByLabel('Razão social').fill('Empresa Teste LTDA');
  await company.getByLabel('CNPJ').fill('11222333000100');
  await company.getByRole('button', { name: 'Salvar empresa' }).click();
  await expect(company.getByText('CNPJ inválido')).toBeVisible();
  // CNPJ fictício com dígitos válidos
  await company.getByLabel('CNPJ').fill('11222333000181');
  await expect(company.getByLabel('CNPJ')).toHaveValue('11.222.333/0001-81');
  await company.getByRole('button', { name: 'Salvar empresa' }).click();
  await expect(company.getByText('Dados da empresa salvos')).toBeVisible();

  await page.goto('/accounts');
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill('Caixa PJ');
  await page.getByTestId('account-balance').fill('5000');
  await page.getByTestId('account-owner').selectOption('business');
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item')).toContainText('Empresa');
  await page.goto('/dashboard');
  await expect(page.getByTestId('ownership')).toContainText(/empresa R\$\s*5\.000,00/);

  await page.goto('/profile');
  const advisor = page.getByTestId('advisor-form');
  await advisor.getByLabel('E-mail do consultor').fill(ADVISOR.email);
  await advisor.getByRole('button', { name: 'Autorizar consultor' }).click();
  await expect(advisor.getByText('Marque a autorização')).toBeVisible();
  await advisor.getByLabel('E-mail do consultor').fill(ADVISOR.email);
  await advisor.getByRole('checkbox').check();
  await advisor.getByRole('button', { name: 'Autorizar consultor' }).click();
  await expect(page.getByRole('button', { name: 'Remover acesso' })).toBeVisible();
  await logout(page);

  await loginViaUI(page, ADVISOR.email, ADVISOR.password);
  await expect(page).toHaveURL(/\/$/);
  await page.getByTestId('client-item').filter({ hasText: user.name }).click();
  await expect(page.getByTestId('client-company')).toContainText('11.222.333/0001-81');
  const clientUrl = page.url();
  await logout(page);

  await loginViaUI(page, user.email, user.password);
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Remover acesso' }).click();
  await expect(page.getByRole('button', { name: 'Autorizar consultor' })).toBeVisible();
  await logout(page);

  // sem autorização, o consultor não abre mais o cliente
  await loginViaUI(page, ADVISOR.email, ADVISOR.password);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('client-item').filter({ hasText: user.name })).toHaveCount(0);
  await page.goto(clientUrl);
  await expect(page.getByTestId('client-company')).toHaveCount(0);
});
