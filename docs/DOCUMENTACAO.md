# MIRROR — Documentação do Projeto (v2)

> Painel pessoal de produtividade com estética de "HUD" (interface de sistema), que transforma tarefas do dia em XP, níveis, sequências (streaks) e conquistas.

Decisões de arquitetura: [`docs/adr/`](adr/README.md) · Plano de correção: [`docs/PLANO.md`](PLANO.md) · API: [`backend/README.md`](../backend/README.md)

---

## 1. O que é

**MIRROR** é um **gerenciador de tarefas diárias gamificado**. O nome resume a ideia: o sistema é um *espelho* do seu dia e mostra, em números, quanto do que você planejou foi realmente feito.

Na versão 2 o projeto deixou de ser uma página estática com dados no navegador e passou a ter:

- **Contas de usuário** (cadastro e login), cada pessoa vê só as próprias tarefas.
- **API própria** em Node.js com banco SQLite.
- **Regras do jogo no servidor**: XP, nível e streak não podem ser alterados pelo navegador.
- **Front reorganizado em Atomic Design**, sem Tailwind e com política de segurança (CSP) estrita.
- **Testes automáticos**, incluindo uma suíte de ataques comuns.

## 2. Para que serve

Combater a procrastinação dando retorno imediato a cada tarefa concluída:

1. Você define o que vai fazer hoje e escolhe a dificuldade.
2. Ao concluir, ganha XP — o **dobro** se concluir em até 1 hora.
3. O painel mostra **desempenho** (% concluído) contra **procrastinação** (% pendente).
4. Fechar todas as tarefas do dia conta como **dia de sucesso**, que alimenta o **streak** e o **ciclo semanal**.

## 3. Tecnologias

| Camada | Tecnologia |
|---|---|
| Servidor | Node.js ≥ 22.13 (`node:http`, `node:crypto`); em produção, função serverless da Vercel — [ADR 0003](adr/0003-backend-node-nativo.md), [ADR 0026](adr/0026-vercel-e-turso.md) |
| Banco | SQLite: Turso em produção, arquivo local no desenvolvimento (`@libsql/client`) — [ADR 0026](adr/0026-vercel-e-turso.md) |
| Autenticação | Senha com scrypt; cookie HttpOnly no navegador, token Bearer para clientes de API — [ADR 0006](adr/0006-autenticacao.md), [ADR 0023](adr/0023-sessao-em-cookie-httponly.md) |
| Front | HTML, CSS próprio e JavaScript (ES modules), Web Components — [ADR 0009](adr/0009-frontend-atomic-design.md) |
| Fontes | Inter e JetBrains Mono, servidas pelo próprio site — [ADR 0024](adr/0024-fontes-locais-e-pwa.md) |
| Testes | `node:test` (backend e front), Playwright (E2E) e coleção Postman |
| Hospedagem | Vercel + Turso — [ADR 0026](adr/0026-vercel-e-turso.md) |

Duas dependências: `@libsql/client` (banco) e `@playwright/test` (só para testes). Rode `npm install` uma vez.

## 4. Estrutura

```
mirror/
├── backend/      API (src/) e testes (test/unit, test/integration, test/security)
├── frontend/     index.html, css/ e js/{core, atoms, molecules, organisms, templates, pages}
├── postman/      coleção e ambiente para testar a API
├── docs/         esta documentação, plano, roteiro e ADRs
├── .claude/      regras para o Claude (rules/) e configuração de preview
├── CLAUDE.md     guia do projeto
└── package.json  scripts start/test
```

## 5. Como executar

Em produção: **https://mirror-lovat-psi.vercel.app** ([docs/DEPLOY.md](DEPLOY.md)). Localmente:

```powershell
npm start
```

Abra http://localhost:3000, crie uma conta e use o painel. Os dados ficam em `data/mirror.db` (fora do git).

```powershell
npm test
```

Roda todos os testes (backend, front e segurança).

## 6. Interface

Em telas grandes, grade de 3 colunas (3 · 6 · 3). No celular, os blocos empilham e NOVA TAREFA vem primeiro. Os textos explicam o que fazer em linguagem direta (revisão de UX após o teste de usabilidade); antes da primeira tarefa do dia, foco e pendente mostram "—".

| Coluna | Bloco | O que mostra |
|---|---|---|
| Esquerda | **DESEMPENHO DO DIA** | Foco e pendente (%), tarefas, concluídas, XP base e sequência |
| | **PROGRESSÃO** | Nível e barra de XP |
| | **RESUMO** | Situação do dia e próximo passo |
| Centro | **NOVA TAREFA** | Título + dificuldade (Leve / Média / Pesada) e Enter; horário e descrição opcionais (tarefas com horário aparecem primeiro, em ordem) |
| | **TAREFAS DE HOJE** | Tarefas de hoje com filtros Todas / Pendentes / Concluídas, concluir, editar o título (lápis; Enter salva, Esc cancela) e remover |
| Direita | **CICLO SEMANAL** | Últimos 7 dias: sucesso, não fechado, em andamento ou vazio |
| | **STATUS DO DIA** | Aguardando, dia iniciado, em andamento ou dia concluído |
| | **CONQUISTAS** | 11 conquistas |
| | **ESTATÍSTICAS** | Maior sequência, ações rápidas, metas alcançadas, tarefas abandonadas |

No topo: marca, navegação **PAINEL / HÁBITOS / HISTÓRICO**, nome da pessoa e os botões **PERFIL** e **SAIR**.

**HÁBITOS** (`#/habitos`) cria tarefas que se repetem: título, dificuldade, dias da semana (todos marcados por padrão) e, se quiser, horário e descrição, que passam para a tarefa do dia. No dia certo, a tarefa aparece sozinha no painel com a etiqueta **HÁBITO**, na primeira vez que você abre o app. Dias em que você não abriu o app não ganham tarefas pendentes. Excluir a tarefa do dia não a recria; excluir o hábito mantém as tarefas que ele já criou — [ADR 0020](adr/0020-habitos.md).

**HISTÓRICO** (`#/historico`) mostra os últimos 7, 30 ou 90 dias: dias de sucesso, dias ativos, foco médio e XP do período; um gráfico de barras com o foco de cada dia (passe o mouse para ver os números); e uma tabela dos dias com tarefas. **VER** em uma linha mostra as tarefas daquele dia, só para leitura — [ADR 0019](adr/0019-historico.md).

**PERFIL** abre um diálogo para trocar nome e fuso horário, trocar a senha (encerra as outras sessões) e excluir a conta (pede a senha; apaga tudo, sem volta) — [ADR 0018](adr/0018-perfil-conta-e-edicao.md).

No mesmo diálogo, **SEUS DADOS**: **BAIXAR MEUS DADOS** gera um arquivo `.json` com hábitos e tarefas; **IMPORTAR** restaura esse arquivo numa conta sem tarefas nem hábitos (por exemplo, uma conta nova) — [ADR 0021](adr/0021-exportar-importar.md).

## 7. Regras do jogo

Todas em `backend/src/domain/game.js` e cobertas por testes ([ADR 0005](adr/0005-regras-no-servidor-estado-derivado.md)).

| Dificuldade | XP | Peso |
|---|---|---|
| LEVE | 10 | 1 |
| MÉDIA | 25 | 2 |
| PESADA | 50 | 3 |

- **Ação rápida (QUICK):** concluída em até 1 hora depois de criada vale **2× XP**.
- **Nível:** passar do nível N custa N × 150 XP. O nível é calculado a partir do XP total, então desmarcar uma tarefa pode descer de nível.
- **Dia de sucesso:** dia com pelo menos uma tarefa e todas concluídas.
- **Streak:** dias de sucesso seguidos. Enquanto o dia de hoje está aberto, conta até ontem.
- **"Hoje"** é calculado no fuso horário da pessoa, informado no cadastro. Só tarefas de hoje podem ser marcadas, desmarcadas ou renomeadas ([ADR 0007](adr/0007-hoje-no-fuso-do-usuario.md)). O fuso pode ser trocado no perfil, no máximo uma vez a cada 24 horas.
- **Editar o título** não muda XP, conclusão nem o selo QUICK.
- **Remover:** tarefa pendente removida conta como **abandono**; tarefa concluída removida sai do XP.
- **Metas alcançadas:** total de dias de sucesso.

- **Maior sequência:** o maior streak já feito (aparece na telemetria). As conquistas de sequência usam esse valor, então não somem quando o streak atual quebra.

| Conquista | Como desbloquear |
|---|---|
| 01 PRIMEIRO PASSO | Concluir 1 tarefa |
| 02 CONSISTÊNCIA | 3 dias de sucesso seguidos |
| 03 FOCO | Concluir 10 tarefas |
| 04 EVOLUÇÃO | Nível 5 |
| 05 MARATONA | 7 dias de sucesso seguidos |
| 06 RELÂMPAGO | 10 ações rápidas (QUICK) |
| 07 PESO PESADO | Concluir 10 tarefas pesadas |
| 08 RITUAL | Concluir 30 tarefas de hábitos |
| 09 INABALÁVEL | 30 dias de sucesso seguidos |
| 10 CENTURIÃO | Concluir 100 tarefas |
| 11 MESTRE | Nível 10 |

Cada conquista mostra a dica na tela ([ADR 0022](adr/0022-conquistas.md)).

## 8. Arquitetura

```
Navegador ──(mesma origem, JSON + Bearer)──► Node.js
  pages/       chamam a API e distribuem os dados          http/      roteador, validação, erros, headers
  templates/   layout                                      modules/   auth, tasks, dashboard
  organisms/   cartões (Web Components com herança)        domain/    regras do jogo (funções puras)
  molecules/   combinações (funções puras)                 db/        SQLite
  atoms/       peças mínimas (funções puras)
```

- **Front:** `BaseElement` → `CardElement` → cada cartão. Componentes não chamam a API; emitem eventos e a página trata. Todo HTML passa pelo template `html\`...\``, que escapa os dados.
- **Back:** cada recurso tem `routes.js` (HTTP) e `service.js` (SQL). Erros são classes filhas de `HttpError`.
- **Mesma origem:** o servidor serve a API e o front, sem CORS ([ADR 0008](adr/0008-mesma-origem.md)).

## 9. Segurança

Detalhes em [ADR 0011](adr/0011-seguranca-e-testes-de-regressao.md) e [.claude/rules/seguranca.md](../.claude/rules/seguranca.md). Testado automaticamente contra:

SQL injection · XSS armazenado · IDOR · autenticação quebrada · força bruta · enumeração de usuários · senha fraca · mass assignment · payload gigante · JSON malformado · Content-Type errado · prototype pollution · path traversal · clickjacking/headers · CORS · CSRF · método não permitido.

- **Sessão:** no navegador, fica num cookie que o JavaScript não lê (HttpOnly), enviado só para a API e só pelo próprio site. Nada fica no `localStorage` ([ADR 0023](adr/0023-sessao-em-cookie-httponly.md)).
- **Nada de terceiros:** fontes, estilos e scripts vêm só do próprio site ([ADR 0024](adr/0024-fontes-locais-e-pwa.md)).

## 9.1 Instalar como app e acessibilidade

- **PWA:** no celular ou no Chrome, "Instalar app" ou "Adicionar à tela inicial". Sem internet a interface abre, mas as ações precisam de conexão ([ADR 0024](adr/0024-fontes-locais-e-pwa.md)).
- **Acessibilidade:** todo texto com contraste ≥ 4,5:1 (testado automaticamente), uso completo pelo teclado, "Pular para o conteúdo" no primeiro Tab, rótulos para leitores de tela e animações desligadas para quem pede menos movimento ([ADR 0025](adr/0025-acessibilidade-e-e2e.md)).
- **Testes de ponta a ponta:** 7 fluxos rodam num Chromium real a cada PR.

## 10. Problemas da v1 e situação

| Problema da v1 | Situação na v2 |
|---|---|
| `scriptS.js` quebrava em servidor Linux | Resolvido: front novo com caminhos testados |
| Dados só no `localStorage` | Resolvido: contas e banco no servidor |
| "Metas alcançadas" sempre 0 | Resolvido: conta dias de sucesso |
| `markNotDone` sem uso | Removida |
| Lixeira invisível no celular e no teclado | Resolvido: visível no toque e no foco |
| Streak zerava à tarde | Resolvido: cálculo só com datas |
| Desmarcar não descia de nível | Resolvido: nível derivado do XP |
| Textos PT-BR/PT-PT misturados | Resolvido: textos em PT-BR |
| Nome antigo no CSS | Removido |
| Tailwind via CDN | Removido: CSS próprio |

## 11. Limitações conhecidas

- Sem recuperação de senha por e-mail ("esqueci minha senha") e sem troca de e-mail: o app ainda não envia e-mails.
- Dados da v1 (no `localStorage`) não são migrados.
- Produção na Vercel com banco Turso ([docs/DEPLOY.md](DEPLOY.md)); o GitHub Pages não serve o app.
- Rate limit em memória: vale para um único processo do servidor.
- Offline, a interface abre, mas não dá para criar nem concluir tarefas até a conexão voltar.
