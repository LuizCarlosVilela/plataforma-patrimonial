# Prompt: validar e finalizar o fluxo completo da plataforma

Cole o bloco abaixo numa sessão NOVA (após /clear), ou use `/loop` com ele.

---

Siga o "Modo autônomo" do CLAUDE.md. Trabalhe SEM parar e SEM pedir confirmação até concluir toda a lista abaixo.
Objetivo: validar e terminar todas as telas e fluxos da plataforma, de ponta a ponta.

## Estado e retomada
- Crie/atualize `PROGRESSO.md` na raiz: uma linha por item (`[ ]` pendente, `[x]` feito, `[!]` bloqueado + motivo).
- Ao iniciar, leia `PROGRESSO.md`; se existir, retome do primeiro item pendente.
- Atualize o arquivo após CADA item concluído (é isso que sobrevive a um compact).

## Itens (em ordem; 1 branch + 1 PR por item)
Para cada item: (a) subagente `Explore` mapeia o código atual da tela/rota; (b) implemente o que faltar ou estiver quebrado; (c) escreva/atualize o teste e2e em `tests/e2e/`; (d) rode o loop de validação; (e) PR → CI → merge.

1. **Auth**: `(auth)/login`, `(auth)/register`, redirecionamento por perfil (cliente x assessor), logout, rota protegida sem sessão.
2. **Cliente · Dashboard** `(client)/dashboard`: patrimônio total, resumo de contas e metas, estados vazio/loading/erro.
3. **Cliente · Contas** `(client)/accounts`: listar, criar, editar, remover; saldos coerentes com o dashboard.
4. **Cliente · Transações** `(client)/transactions`: listar, filtrar, paginar, criar; reflete em contas e dashboard.
5. **Cliente · Metas** `(client)/goals`: criar, editar, progresso, concluir.
6. **Concierge IA** `(client)/concierge` + `api/advisor/{chat,conversations}`: criar conversa, enviar mensagem, streaming, histórico, tools do `src/server/advisor/`, tratamento de erro do LLM.
7. **Navegação**: `components/layout/sidebar.tsx` e `mobile-bottom-nav.tsx` (todos os links levam a telas existentes; item ativo correto; mobile 375px).
8. **Assessor** `(advisor)`: SOMENTE validar (smoke test e2e). NÃO alterar o código — é o assessor humano.
9. **Fluxo completo e2e**: registrar → login → criar conta → lançar transação → criar meta → conversar com o concierge → ver tudo refletido no dashboard → logout.
10. **Hardening final**: `tsc`, `lint`, `build` limpos; sem `console.error` nas telas; checar responsivo (375px e 1280px) com Playwright e screenshots.

## Regras
- Contexto: delegue exploração e implementação a subagentes; revisão por subagente separado que recebe só o diff.
- Se um item falhar 5 ciclos no mesmo erro: marque `[!]` com o motivo, abra issue (`gh issue create`) e SIGA para o próximo.
- Prisma: mudanças de schema só com `prisma migrate dev`; nunca reset/apagar dados. Mantenha o seed (`prisma/seed.ts`) funcionando.
- Next.js desta versão tem mudanças: consulte `node_modules/next/dist/docs/` antes de escrever código de rota/página.
- Nunca `push --force`, nunca deploy manual em produção.
- Só pare quando todos os itens estiverem `[x]` ou `[!]`. Ao final, imprima: tabela do `PROGRESSO.md`, PRs mergeados, bloqueios e o que precisa de decisão humana.
