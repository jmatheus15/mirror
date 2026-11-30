# 0019 — Histórico de dias anteriores

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
As tarefas antigas ficavam no banco, mas não havia como vê-las: o painel só mostra hoje e a semana.

## Decisão

### API
- `GET /api/history?days=7|30|90` (padrão 30) devolve um item por dia, do mais antigo para hoje — `{date, weekday, status, total, completed, focus, xp}` — e um `summary` do período: dias ativos, dias de sucesso, foco médio e XP.
  - O **foco médio considera só dias com tarefas**: dia vazio não é dia ruim.
  - Os períodos são uma lista fechada (KISS): nada de intervalos arbitrários, que permitiriam pedir anos de dados de uma vez.
- `GET /api/tasks?date=AAAA-MM-DD` reaproveita a rota de tarefas para um dia passado (DRY). A data precisa existir de verdade (`isValidDate` recusa `2026-02-31` e `2026-13-01`) e não pode estar no futuro.
- **Tarefas de dias passados continuam só leitura** (ADR 0007): o histórico mostra, não altera.
- `dayStatus()`, `lastDates()` e `groupByDate()` passam a ser compartilhados entre semana, painel e histórico (DRY).

### Front
- Página própria, aberta por um link no cabeçalho. **Rotas por hash** (`#/` e `#/historico`): o botão Voltar do navegador funciona e não há configuração no servidor. Isto amplia o "sem roteador" do ADR 0009 com o mínimo possível: um mapa de hash → página.
- `AppPage` vira a classe base das páginas logadas (cabeçalho, diálogo de perfil, erros, sair); `DashboardPage` e `HistoryPage` herdam dela.
- Gráfico de barras de **série única** (foco % por dia), em SVG gerado por função pura e testável. Cor: o azul do app, contraste ≥ 3:1 sobre o fundo (validado com o script do método de dataviz). Sem legenda (uma série só); o título nomeia a série. Hover com `<title>` nativo em uma área do tamanho do dia inteiro, maior que a barra. A **tabela** de dias é a alternativa acessível ao gráfico.

## Alternativas consideradas
- Biblioteca de gráficos (Chart.js) — dependência e script externo, contra a CSP e o ADR 0003.
- Barras com `<div>` e `style="height: …"` — bloqueado pela CSP (ADR 0010).
- Roteador com History API — exigiria o servidor responder `index.html` em qualquer caminho.

## Consequências
O histórico recalcula a partir de todas as tarefas do usuário (mesmo atalho do ADR 0005). As pontas das barras são retas: o SVG se estica com a largura da tela, o que distorceria cantos arredondados.
