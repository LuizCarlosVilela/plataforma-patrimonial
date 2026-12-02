import { test, expect } from '@playwright/test';

test('o CSS é compilado e aplicado', async ({ page }) => {
  await page.goto('/login');
  // Sem o Tailwind compilado, o botão fica com o fundo padrão do navegador.
  await expect(page.getByTestId('login-submit')).toHaveCSS('border-radius', /^(?!0px)\d+px$/);
});
