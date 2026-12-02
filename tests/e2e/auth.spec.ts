import { test, expect } from '@playwright/test';
import {
  ADVISOR,
  collectConsoleErrors,
  expectNoConsoleErrors,
  loginViaUI,
  logout,
  registerAndLogin,
  registerViaUI,
  uniqueUser,
} from './helpers';

test.describe('Auth', () => {
  test('registra novo usuário e redireciona para /login?registered=true', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerViaUI(page, uniqueUser('reg'));
    expectNoConsoleErrors(errors);
  });

  test('e-mail duplicado mostra erro', async ({ page }) => {
    const user = uniqueUser('dup');
    await registerViaUI(page, user);
    await page.goto('/register');
    await page.getByTestId('register-name').fill(user.name);
    await page.getByTestId('register-email').fill(user.email);
    await page.getByTestId('register-password').fill(user.password);
    await page.getByTestId('register-confirm').fill(user.password);
    await page.getByTestId('register-submit').click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.getByText(/já|existe|cadastrad/i).first()).toBeVisible();
  });

  test('login com senha errada mostra erro', async ({ page }) => {
    const user = uniqueUser('bad');
    await registerViaUI(page, user);
    await loginViaUI(page, user.email, 'senhaerrada999');
    await expect(page.getByTestId('login-error')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('login correto vai para /dashboard', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page, uniqueUser('ok'));
    await expect(page.getByTestId('net-worth')).toBeVisible();
    expectNoConsoleErrors(errors);
  });

  test('consultor vai para /', async ({ page }) => {
    await loginViaUI(page, ADVISOR.email, ADVISOR.password);
    await expect(page).toHaveURL(/\/$/);
  });

  test('rotas protegidas redirecionam para /login sem sessão', async ({ page }) => {
    for (const path of ['/dashboard', '/accounts', '/transactions', '/goals', '/concierge']) {
      await page.goto(path);
      await expect(page, `rota ${path}`).toHaveURL(/\/login/);
    }
  });

  test('API do concierge responde 401 JSON sem sessão', async ({ request }) => {
    const res = await request.get('/api/advisor/conversations');
    expect(res.status()).toBe(401);
    expect(res.headers()['content-type']).toContain('application/json');
  });

  test('cliente não acessa área do assessor', async ({ page }) => {
    await registerAndLogin(page, uniqueUser('cli'));
    await page.goto('/clients');
    await expect(page).not.toHaveURL(/\/clients/);
  });

  test('logout limpa sessão e vai para /login', async ({ page }) => {
    await registerAndLogin(page, uniqueUser('out'));
    await logout(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});
