import { test, expect } from '@playwright/test';
import { collectConsoleErrors, expectNoConsoleErrors, registerAndLogin } from './helpers';

const ROUTES = ['/dashboard', '/accounts', '/transactions', '/goals', '/concierge', '/wealth', '/planning', '/reports', '/categories', '/profile', '/more', '/cards', '/budgets', '/tags', '/calendar', '/performance', '/import', '/reports/export'];

test.describe('Navegação', () => {
  test('nenhum link interno do cliente leva a 404 (375px)', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.setViewportSize({ width: 375, height: 800 });
    await registerAndLogin(page);

    for (const route of ROUTES) {
      const res = await page.goto(route);
      expect(res?.status(), `status de ${route}`).toBeLessThan(400);
      await expect(page).toHaveURL(new RegExp(`${route}$`));

      // Todos os links internos visíveis da página devem resolver sem 404.
      const hrefs = await page.locator('a[href^="/"]:visible').evaluateAll((els) =>
        Array.from(new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute('href') ?? ''))),
      );
      for (const href of hrefs) {
        if (href.startsWith('/api')) continue;
        const r = await page.request.get(href, { maxRedirects: 5 });
        expect(r.status(), `link ${href} em ${route}`).toBeLessThan(400);
      }
    }
    expectNoConsoleErrors(errors);
  });

  test('clicar nos itens de navegação visíveis leva a páginas válidas', async ({ page }) => {
    await registerAndLogin(page);
    await page.goto('/dashboard');
    const hrefs = await page
      .locator('nav a[href^="/"]:visible, aside a[href^="/"]:visible')
      .evaluateAll((els) => Array.from(new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute('href') ?? ''))));
    expect(hrefs.length).toBeGreaterThan(0);

    for (const href of hrefs) {
      await page.goto('/dashboard');
      await page.locator(`nav a[href="${href}"]:visible, aside a[href="${href}"]:visible`).first().click();
      await page.waitForLoadState('domcontentloaded');
      await expect(page.getByText(/\b404\b|not found|não encontrad/i)).toHaveCount(0);
      expect(page.url(), `após clicar ${href}`).not.toMatch(/\/client\//);
    }
  });
});
