# MIRROR — Frontend

HTML + CSS próprio + JavaScript (ES modules), sem build e sem dependências. Servido pelo backend (`npm start`).
Decisões: [ADR 0009](../docs/adr/0009-frontend-atomic-design.md) e [ADR 0010](../docs/adr/0010-css-proprio-e-csp.md).

## Atomic Design

| Nível | Pasta | Forma | Exemplos |
|---|---|---|---|
| Átomos | `js/atoms/` | funções puras → `html\`\`` | `button`, `label`, `progressBar`, `effortTag`, `input` |
| Moléculas | `js/molecules/` | funções puras → `html\`\`` | `taskItem`, `effortSelector`, `filterTabs`, `weekDay` |
| Organismos | `js/organisms/` | Web Components | `<mr-task-list>`, `<mr-performance-card>`, `<mr-login-form>` |
| Templates | `js/templates/` | Web Components sem dados | `<mr-dashboard-template>`, `<mr-auth-template>` |
| Páginas | `js/pages/` | Web Components + API | `<mr-dashboard-page>`, `<mr-login-page>` |

O CSS segue a mesma ordem: `tokens.css` → `base.css` → `atoms.css` → `molecules.css` → `organisms.css` → `templates.css`.

## Herança

```
HTMLElement
└── BaseElement        dados, render() com html``, emit(), on()      js/core/base-element.js
    ├── CardElement    moldura de cartão, cabeçalho, "Carregando…"    js/core/card-element.js
    │   ├── PerformanceCard, ProgressionCard, DiagnosticCard, WeekCard,
    │   │   CycleCard, AchievementsCard, TelemetryCard           (só implementam body())
    │   ├── TaskTerminal                                          (estado próprio, emite task:create)
    │   └── TaskList                                              (emite task:toggle, task:rename, task:delete, filter:change)
    ├── AppHeader, LoginForm, ProfileDialog                       (ProfileDialog usa <dialog> nativo)
    ├── DashboardTemplate, AuthTemplate
    └── DashboardPage, LoginPage
```

## Fluxo de dados

1. `main.js` mostra `<mr-login-page>` ou `<mr-dashboard-page>` conforme houver token.
2. A página busca `/api/dashboard` e `/api/tasks` e entrega os dados com `el.data = ...`.
3. Componentes emitem eventos; a página chama a API e recarrega.

## Segurança

- Todo HTML passa por `html\`\`` (escapa dados). `innerHTML` só em `BaseElement.render` — há teste garantindo.
- Sem scripts ou estilos inline; a CSP do servidor bloqueia qualquer coisa fora de `'self'`.

## Testes

```powershell
node --test "frontend/test/**/*.test.js"
```
