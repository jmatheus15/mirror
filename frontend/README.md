# MIRROR — Frontend

HTML + CSS próprio + JavaScript (ES modules), sem build e sem dependências. Servido pelo backend (`npm start`).
Decisões: [ADR 0009](../docs/adr/0009-frontend-atomic-design.md) e [ADR 0010](../docs/adr/0010-css-proprio-e-csp.md).

## Atomic Design

| Nível | Pasta | Forma | Exemplos |
|---|---|---|---|
| Átomos | `js/atoms/` | funções puras → `html\`\`` | `button`, `label`, `progressBar`, `effortTag`, `input`, `select`, `navLink` |
| Moléculas | `js/molecules/` | funções puras → `html\`\`` | `taskItem`, `effortSelector`, `tabs`, `weekDay`, `focusChart`, `historyRow` |
| Organismos | `js/organisms/` | Web Components | `<mr-task-list>`, `<mr-performance-card>`, `<mr-focus-chart>`, `<mr-profile-dialog>` |
| Templates | `js/templates/` | Web Components sem dados | `<mr-dashboard-template>`, `<mr-history-template>`, `<mr-auth-template>` |
| Páginas | `js/pages/` | Web Components + API | `<mr-dashboard-page>`, `<mr-history-page>`, `<mr-login-page>` |

O CSS segue a mesma ordem: `tokens.css` → `base.css` → `atoms.css` → `molecules.css` → `organisms.css` → `templates.css`.

## Herança

```
HTMLElement
└── BaseElement        dados, render() com html``, emit(), on()      js/core/base-element.js
    ├── CardElement    moldura de cartão, cabeçalho, "Carregando…"    js/core/card-element.js
    │   ├── PerformanceCard, ProgressionCard, DiagnosticCard, WeekCard,
    │   │   CycleCard, AchievementsCard, TelemetryCard           (só implementam body())
    │   ├── TaskTerminal                                          (estado próprio, emite task:create)
    │   │   └── HabitForm                                         (+ dias da semana, emite habit:create)
    │   ├── HabitList                                             (emite habit:delete)
    │   ├── TaskList                                              (emite task:toggle, task:rename, task:delete, filter:change)
    │   └── HistorySummary, FocusChart, HistoryTable, DayDetail   (histórico)
    ├── AppHeader, LoginForm, ProfileDialog                       (ProfileDialog usa <dialog> nativo)
    ├── DashboardTemplate, HistoryTemplate, AuthTemplate
    ├── AppPage        cabeçalho, perfil, erros, sair                 js/core/app-page.js
    │   ├── DashboardPage
    │   ├── HabitsPage
    │   └── HistoryPage
    └── LoginPage
```

## Fluxo de dados

1. `main.js` escolhe a página: sem token, `<mr-login-page>`; com token, `#/habitos` → `<mr-habits-page>`, `#/historico` → `<mr-history-page>` e o resto → `<mr-dashboard-page>`.
2. A página busca na API e entrega os dados com `el.data = ...` (cartões marcados com `data-feed`).
3. Componentes emitem eventos; a página chama a API e recarrega.

## Segurança

- Todo HTML passa por `html\`\`` (escapa dados). `innerHTML` só em `BaseElement.render` — há teste garantindo.
- Sem scripts ou estilos inline; a CSP do servidor bloqueia qualquer coisa fora de `'self'`.

## Testes

```powershell
node --test "frontend/test/**/*.test.js"
```
