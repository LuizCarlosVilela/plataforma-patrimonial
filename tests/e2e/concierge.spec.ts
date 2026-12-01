import { test, expect } from '@playwright/test';
import { collectConsoleErrors, expectNoConsoleErrors, registerAndLogin } from './helpers';

test.describe('Concierge', () => {
  test('envia pergunta e recebe resposta (fallback sem chave de LLM)', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await page.goto('/concierge');

    await page.getByTestId('chat-input').fill('Qual é o meu patrimônio líquido?');
    await page.getByTestId('chat-send').click();

    await expect(page.getByTestId('chat-message').filter({ hasText: 'patrimônio líquido?' })).toBeVisible();
    await expect(page.getByTestId('chat-message')).toHaveCount(2, { timeout: 60_000 });
    await expect(page.getByTestId('chat-message').nth(1)).toContainText(/patrimônio/i);
    await expect(page.getByTestId('chat-error')).toHaveCount(0);

    // Retomada após reload
    await page.reload();
    await expect(page.getByTestId('chat-message')).toHaveCount(2);
    expectNoConsoleErrors(errors);
  });

  test('mostra erro amigável quando a API falha (500) sem console.error', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await registerAndLogin(page);
    await page.route('**/api/advisor/chat', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'boom' }) }),
    );
    await page.goto('/concierge');
    await page.getByTestId('chat-input').fill('Olá');
    await page.getByTestId('chat-send').click();
    await expect(page.getByTestId('chat-error')).toContainText(/indisponível/i);
    // O 500 simulado gera log de rede do navegador ("Failed to load resource"); ignorado aqui.
    expect(errors.filter((e) => !/Failed to load resource/i.test(e))).toEqual([]);
  });

  test('lista e exclui conversas', async ({ page }) => {
    await registerAndLogin(page);
    await page.goto('/concierge');
    await page.getByTestId('chat-input').fill('Resuma minhas contas');
    await page.getByTestId('chat-send').click();
    await expect(page.getByTestId('chat-message')).toHaveCount(2, { timeout: 60_000 });

    await page.getByTestId('chat-history').click();
    await expect(page.getByTestId('chat-conversation-item')).toHaveCount(1);
    await page.getByTestId('chat-conversation-delete').click();
    await expect(page.getByTestId('chat-conversation-item')).toHaveCount(0);
    await expect(page.getByTestId('chat-message')).toHaveCount(0);
  });
});
