# Backlog do PO — Plataforma Patrimonial (validar-fluxo-completo)

Regra desta rodada: escrever tudo primeiro; tsc/lint/build/e2e só rodam no final.

## Decisões de produto (PO)
- Sessão por cookie httpOnly assinado (HMAC, `node:crypto`), sem nova dependência. Senha com `scrypt` (`node:crypto`).
- Campo `passwordHash String? @map("password_hash")` em `User` (opcional, não quebra o seed). Seed passa a gravar senha demo `demo1234` para os dois usuários.
- Perfis: CLIENT → `/dashboard`; ADVISOR → `/` (dashboard do assessor, código existente, não alterar). `src/app/page.tsx` é removido (conflita com `(advisor)/page.tsx`).
- Contrato compartilhado: `src/server/auth/session.ts` exporta `getSessionUser()` (retorna `{id,name,email,role}|null`) e `requireUser()` (redirect `/login` se nulo). Nenhuma action aceita `userId` do cliente: sempre usa a sessão.
- `data-testid` estáveis para e2e (lista abaixo).

## Histórias e critérios de aceite
1. **Auth** — Como visitante quero cadastrar, entrar e sair.
   - Registro valida nome/e-mail/senha (>=8), cria CLIENT, e-mail duplicado dá erro claro, redireciona p/ `/login?registered=true`.
   - Login com senha errada mostra erro; certo redireciona por perfil.
   - Logout (sidebar e header) limpa cookie e vai a `/login`.
   - Rotas `/dashboard,/accounts,/transactions,/goals,/concierge,/api/advisor/*` exigem sessão (proxy do Next 16, ver `node_modules/next/dist/docs/`); CLIENT não acessa `/` e `/clients` do assessor.
   - testids: `login-email`, `login-password`, `login-submit`, `login-error`, `register-name`, `register-email`, `register-password`, `register-submit`, `logout-button`.
2. **Dashboard** — patrimônio líquido, metas e últimas transações do usuário logado; atalhos funcionam; estado vazio amigável. testid `net-worth`.
3. **Contas** — listar, criar, editar, excluir (com confirmação inline, sem `window.confirm`). Só do dono. testids: `account-new`, `account-name`, `account-type`, `account-balance`, `account-save`, `account-item`, `account-delete`.
4. **Transações** — listar do banco, filtrar (tipo, conta, texto, período) via `searchParams`, paginar (20/página), criar pelo modal. testids: `tx-new`, `tx-description`, `tx-amount`, `tx-save`, `tx-row`, `tx-filter-type`, `tx-next`, `tx-prev`.
5. **Metas** — listar, criar, aportar valor, excluir; progresso correto; só do dono. testids: `goal-new`, `goal-title`, `goal-target`, `goal-save`, `goal-item`.
6. **Concierge** — tela + `/api/advisor/chat` e `/conversations` usando a sessão (401 sem login), erro amigável da API no chat, DELETE de conversa. testids: `chat-input`, `chat-send`, `chat-message`.
7. **Navegação** — sidebar sem `/client/*` (rotas reais), mobile nav "Assessor" → `/` só para ADVISOR, item ativo destacado, logout funcional, sem links mortos.
8. **Advisor** — só smoke test e2e (login como consultor, abre `/` e `/clients`). Não alterar código de `(advisor)`.
9. **E2E completo** — register → login → conta → transação → meta → concierge → dashboard → logout, em `tests/e2e/full-flow.spec.ts`; specs por item em `tests/e2e/`. Reduzir projetos do Playwright para chromium + Mobile Chrome.
10. **Hardening** — tsc, lint, build, sem console.error, screenshots 375px/1280px (só na rodada final).

## Pendências humanas
- Criar a migration (`prisma migrate dev`) para as colunas novas em `users`: `password_hash` (auth) e `avatar_url` (já no schema, sem migration). Depois rodar o seed (grava senha `demo1234` para os dois usuários demo).
- Definir `SESSION_SECRET` em produção (sem ele, o login falha em NODE_ENV=production; em dev há fallback explícito).
