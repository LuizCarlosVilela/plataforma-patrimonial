import { expect, type Page } from '@playwright/test';

export const ADVISOR = { email: 'consultor@w1.com.br', password: 'demo1234' };
export const PASSWORD = 'Senha12345';

export type TestUser = { name: string; email: string; password: string };

let counter = 0;

/** Usuário único por teste (timestamp + contador + aleatório). */
export function uniqueUser(prefix = 'e2e'): TestUser {
  counter += 1;
  const id = `${Date.now()}-${counter}-${Math.random().toString(36).slice(2, 7)}`;
  return { name: `Teste ${prefix} ${id}`, email: `${prefix}-${id}@e2e.test`, password: PASSWORD };
}

/** Coleta console.error / pageerror; chame expectNoConsoleErrors() ao final. */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Recursos 404 de terceiros/favicon não são erros da aplicação.
    if (/favicon/i.test(text)) return;
    errors.push(text);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  return errors;
}

export function expectNoConsoleErrors(errors: string[]): void {
  expect(errors, `console.error na página:\n${errors.join('\n')}`).toEqual([]);
}

export async function registerViaUI(page: Page, user: TestUser): Promise<void> {
  await page.goto('/register');
  await page.getByTestId('register-name').fill(user.name);
  await page.getByTestId('register-email').fill(user.email);
  await page.getByTestId('register-password').fill(user.password);
  await page.getByTestId('register-confirm').fill(user.password);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/login\?registered=true/);
}

export async function loginViaUI(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}

/** Registra um usuário novo e entra; termina em /dashboard. */
export async function registerAndLogin(page: Page, user: TestUser = uniqueUser()): Promise<TestUser> {
  await registerViaUI(page, user);
  await loginViaUI(page, user.email, user.password);
  await expect(page).toHaveURL(/\/dashboard/);
  return user;
}

/** Clica no primeiro botão de logout visível (sidebar no desktop, header/menu no mobile). */
export async function logout(page: Page): Promise<void> {
  const menu = page.locator('[data-testid="header-menu"]:visible');
  if ((await page.locator('[data-testid="logout-button"]:visible').count()) === 0) await menu.click();
  const btn = page.locator('[data-testid="logout-button"]:visible, [data-testid="header-logout-button"]:visible').first();
  await btn.click();
  await expect(page).toHaveURL(/\/login/);
}

/** Cria conta via UI (/accounts). */
export async function createAccount(
  page: Page,
  opts: { name: string; type?: string; balance?: string },
): Promise<void> {
  await page.goto('/accounts');
  await page.getByTestId('account-new').click();
  await page.getByTestId('account-name').fill(opts.name);
  if (opts.type) await page.getByTestId('account-type').selectOption(opts.type);
  await page.getByTestId('account-balance').fill(opts.balance ?? '1000');
  await page.getByTestId('account-save').click();
  await expect(page.getByTestId('account-item').filter({ hasText: opts.name })).toBeVisible();
}
