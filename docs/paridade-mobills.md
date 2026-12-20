# Paridade com o Mobills

Levantamento de 2026-12-20, feito na versão web (2.176) em modo somente leitura. Este arquivo não
contém dados pessoais: descreve apenas telas, campos e fluxos.

## 1. Mapa do produto

Menu lateral: **+** (novo lançamento), Dashboard, Contas, Transações, Cartões, Orçamentos, Relatórios,
Mais (Metas, Categorias, Tags, Calendário, Meu desempenho, Importar, Exportar), Configurações, Ajuda.
O seletor de mês no topo vale para o dashboard e as contas.

| Tela | O que tem |
|---|---|
| Dashboard | Cartões: saldo atual, receitas, despesas, total de cartões (cada um leva à tela). Link "Meu desempenho". Rosca de despesas por categoria e de receitas por categoria. Balanço mensal (receitas, despesas, saldo). Faturas abertas/fechadas com vencimento, % do limite, disponível e total. Orçamento total (previsto x gasto, "excedeu"). "Gerenciar tela inicial" |
| Transações | Seletor Todas/Despesas/Receitas/Transferências; busca; filtro; menu (comprovantes, opções de visualização, agrupar por cartão, alerta de pendentes). Cards: saldo atual, receitas, despesas, balanço do mês. Navegação por mês. Tabela: seleção múltipla, status (pago/pendente), data, descrição, categoria (ícone e cor), conta, valor, ações. Fatura aparece agrupada em uma linha |
| Contas | Cartão por conta: ícone da instituição, saldo atual, saldo previsto, "Adicionar despesa", menu. Totais: saldo atual e saldo previsto. Atalhos: nova conta, gráfico |
| Cartões | Alternância faturas abertas/fechadas; cartão com total, vencimento, barra do limite, disponível, "Pagar fatura". Resumo: próximo vencimento, limite disponível, total. Menu do cartão: editar, despesas recorrentes, gráfico, histórico de faturas, arquivar |
| Fatura | Seletor de mês; itens (data, descrição com parcela "4/10", categoria, valor, ações); valor, status, fechamento, vencimento |
| Orçamentos | Mensal, por mês. Geral: restante, % pago, % previsto. Por categoria: meta, despesas pagas, previstas, total, excedido/restante, editar, excluir. Resumo: receitas do mês, despesas planejadas, saldo planejado, economia planejada. "Novo orçamento" |
| Metas | Abas Em andamento/Concluídas; ordenar; criar a partir de modelos (personalizada, reserva de emergência, carro, casa, reforma, viagem, despesas médicas, quitar dívida). Cartão com guardado, %, alvo e prazo ("vencida") |
| Categorias | Despesas e receitas em listas separadas; nome, ícone, cor; ações: detalhes, editar, arquivar, subcategoria. Reordenar e buscar. Cadastro: nome, cor, ícone, "salvar e criar outra" |
| Tags | Lista com nova, editar, excluir e gráfico por tag; paginação |
| Calendário | Grade do mês; clicar no dia mostra lançamentos; filtro "só pendentes" |
| Meu desempenho | Por mês: % economizado, comparação do balanço com o mês anterior, outros indicadores |
| Relatórios | Três modos (rosca, linha, barras); seletor do relatório (ex.: despesas por categoria); mês; filtro; lista com valor e percentual |
| Importar | Dados do banco (arquivo) e planilha Excel |
| Exportar | Período, categorias, contas, tags, situação, tipo; PDF ou XLS |
| Configurações | Abas Preferências (idioma, moeda, tema), Alertas e notificações, Dashboard, Segurança |

## 2. Cadastros

| Formulário | Campos |
|---|---|
| Despesa | Valor; "foi paga"; data (Hoje, Ontem, Outra); descrição (com favorito); categoria; conta; anexo; ignorar transação. Mais detalhes: tags, observação, despesa fixa, repetir N vezes (meses ou outro período). Botões "Salvar e criar nova" e "Salvar" |
| Receita | Igual à despesa, com "recebida" |
| Despesa no cartão | Valor; data; descrição; categoria; cartão; **fatura**; ignorar; mais detalhes |
| Transferência | Valor; data; conta de origem; conta de destino; mais detalhes |
| Conta | Primeiro escolhe a instituição (lista com busca), depois os dados da conta |
| Cartão | Nome, limite, bandeira, conta de pagamento, dia de fechamento, dia de vencimento |
| Categoria | Nome, cor, ícone |

## 3. O que falta na plataforma

Já temos: contas e cartões com limite e datas, bancos com ícone (cor e iniciais), transações com
categoria e observação, transferências no modelo de dados, repetição mensal, metas, categorias com
subcategoria, planejamento com três metas gerais, relatórios por mês, exportação CSV, extrato por mês,
escolha das seções do início.

| # | Lacuna | Camadas | Prioridade |
|---|---|---|---|
| 1 | Pago/pendente em lançamentos; saldo atual x previsto | banco, back, front | P0 |
| 2 | Parcelamento (repetir N vezes, "4/10") e despesa fixa | banco, back, front | P0 |
| 3 | Fatura do cartão: mês da fatura, aberta/fechada, pagar, histórico, disponível | banco, back, front | P0 |
| 4 | Botão "+" global: despesa, receita, cartão, transferência; "salvar e criar nova"; Hoje/Ontem | back, front | P0 |
| 5 | Dashboard: 4 cards, roscas por categoria, balanço, faturas, orçamento | back, front | P0 |
| 6 | Orçamento mensal por categoria | banco, back, front | P1 |
| 7 | Tags; ignorar transação nos totais | banco, back, front | P1 |
| 8 | Categorias separadas por receita/despesa, com ícone, cor e arquivar | banco, back, front | P1 |
| 9 | Arquivar conta e cartão | banco, back, front | P1 |
| 10 | Edição de transação; seleção múltipla; filtro | back, front | P1 |
| 11 | Calendário | back, front | P2 |
| 12 | Meu desempenho; relatórios em linha e barras; receitas por categoria | back, front | P2 |
| 13 | Metas com modelos e abas | front | P2 |
| 14 | Importar OFX/Excel; exportar PDF/XLS | back, front | P2 |
| 15 | Anexos e comprovantes (exige armazenamento de arquivos) | infra | decidir |
| 16 | Várias moedas, alertas e notificações | infra | decidir |

**Situação em 2026-12-20:** lacunas 1 a 14 implementadas e validadas em ambiente local; 15 e 16
dependem de decisão. Fora do escopo atual: sincronização automática com bancos (Open Finance), importar
XLSX, categoria automática na importação.

## 4. Mapeado depois da primeira rodada

- **Nova conta:** após escolher a instituição, há dois modos: automática (sincroniza com o banco, fora do
  nosso escopo sem Open Finance) e manual.
- **Configurações → Alertas:** e-mail de novidades, assinatura, alertas financeiros (vencimentos,
  lembretes, planejamento e metas) e parceiros.
- **Configurações → Dashboard:** o usuário liga e desliga, em duas colunas: despesas por categoria,
  frequência de gastos, balanço mensal, lançamentos pendentes, resumo do orçamento, favoritos,
  calendário de eventos, minhas contas, receitas por categoria, balanço semestral e trimestral, cartões,
  metas, percepções sobre a economia do mês e perfil.
- **Ainda não visto:** formulários de orçamento e de meta personalizada, outras visões de orçamento e de
  relatório, e a aba Segurança.

## 5. Critérios de aceite (usados pelo validador)

1. Cada lacuna P0 e P1 tem o fluxo completo funcionando pela tela, gravando no banco, no celular (375px)
   e no computador.
2. Todo cadastro valida os campos e mostra erro legível; valores usam a máscara de reais.
3. Um usuário nunca lê nem altera dados de outro.
4. Os totais batem: saldo, receitas, despesas, fatura e orçamento conferem entre si.
5. A identidade visual atual (Carvalho Group) é mantida; não se copia marca, logotipo ou arte do Mobills.
6. `tsc`, `lint`, `build` e `test:e2e` passam.
