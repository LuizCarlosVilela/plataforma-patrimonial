# Plataforma Patrimonial — guia rápido

@AGENTS.md

## Onde ficam as coisas
- Schema: `prisma/schema.prisma` (seed em `prisma/seed.ts`)
- Rotas de API: `src/app/api/` (concierge IA: `src/app/api/advisor/{chat,conversations}`)
- Telas: `src/app/(client)/`, `src/app/(advisor)/` (assessor humano — não mexer), `src/app/(auth)/`
- Componentes: `src/components/` (chat do concierge em `src/components/advisor/chat.tsx`, nav em `src/components/layout/`)
- Lógica de servidor do concierge: `src/server/advisor/` (`session.ts`, `tools.ts`, `llm.ts`)
- Prisma client: `src/lib/prisma.ts`

## Regras de economia de contexto
- Nunca leia arquivos inteiros com mais de 500 linhas; use grep ou leia trechos (offset/limit).
- Em comandos com saída longa, filtre: `npm run build 2>&1 | tail -n 30`, `npx prisma ... 2>&1 | tail -n 30`.
- Para tarefas grandes: liste os arquivos que serão alterados antes (Plan Mode), depois `/clear` e execute só o plano.

## Modo autônomo (fluxo completo, sem parar)
Execute feature de ponta a ponta sem pedir confirmação: planejar → implementar → validar → PR → merge.

1. **Plano**: liste os arquivos a alterar e as etapas (curto). Não pergunte, siga.
2. **Subagentes**: delegue para manter o contexto principal pequeno.
   - Explorar/buscar código → `Explore`
   - Implementação paralela de partes independentes → `general-purpose` (um por parte)
   - Revisão final → subagente separado, que recebe só o diff (não a sua conclusão)
3. **Loop de validação** (repita até tudo passar, máx. 5 ciclos por problema):
   `npx tsc --noEmit 2>&1 | tail -n 30` → `npm run lint 2>&1 | tail -n 30` → `npm run build 2>&1 | tail -n 30` → `npm run test:e2e 2>&1 | tail -n 40`
   Se falhar: leia só o erro, corrija a causa, rode de novo. Se travar após 5 ciclos no mesmo erro, registre o bloqueio e siga para outra tarefa.
4. **Entrega**: commit pequeno e claro → `git push` → `gh pr create` → aguarde CI (`gh pr checks --watch`) → corrija se falhar → `gh pr merge --squash --delete-branch`.
5. **Contexto**: saídas longas sempre filtradas; nunca ler arquivo >500 linhas inteiro; se o contexto encher, resuma o estado em um arquivo `PROGRESSO.md` e continue.
6. **Limites**: nunca `push --force`, `migrate reset`, nem deploy manual em produção. Migrations de banco novas: crie com `prisma migrate dev`, nunca apague dados.

## Compact Instructions
Ao compactar, mantenha o resumo CURTO (máx. ~40 linhas) e preserve apenas:
- Estado do `PROGRESSO.md` (item atual, branch, PRs abertas/mergeadas, bloqueios).
- Conta gh ativa (LuizCarlosVilela), worktree e branch atuais.
- Restrições: nunca ler `.env`, nunca `push --force`/`migrate reset`/deploy manual, sem `git stash` puro, Node 20.19.6 via nvm.
- Último erro em aberto (1–3 linhas). Descarte logs, diffs e saídas de comandos.
Use subagentes para qualquer tarefa com saída grande e sempre filtre com `tail`/`head`.
