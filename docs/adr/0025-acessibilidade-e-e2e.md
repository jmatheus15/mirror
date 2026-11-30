# 0025 — Auditoria de acessibilidade e testes de ponta a ponta (Playwright)

- **Status:** Aceita · abre uma exceção de desenvolvimento ao [ADR 0003](0003-backend-node-nativo.md)
- **Data:** 2026-11-30

## Contexto
Os fluxos completos no navegador (cadastro → tarefa → concluir…) eram conferidos só à mão, a cada entrega. Também faltava uma auditoria de acessibilidade.

## Decisão

### Acessibilidade
- Auditoria manual: idioma, títulos, landmarks (`header`, `nav`, `main`), rótulos de campos e botões de ícone, foco visível, `<dialog>` nativo, `aria-pressed`/`aria-current`, status com texto além da cor, `prefers-reduced-motion` e zoom liberado.
- **Problema encontrado e corrigido:** o token `--faint` (#475569) tinha contraste de ~2,5:1 e era usado em **texto** (XP dos botões de dificuldade, contadores dos filtros, dicas das conquistas, placeholder, escala do gráfico). O WCAG pede 4,5:1. O token virou #64748B (≥ 3:1, só para ícones, bordas e enfeites) e esses textos passaram a usar `--dim` (≥ 4,5:1).
- **Botão "Pular para o conteúdo"**: é o primeiro item do Tab e leva o foco ao `<main>`. É um botão e não um link, porque um link `#...` trocaria a rota por hash (ADR 0019).
- **Teste automático de contraste** (`frontend/test/accessibility.test.js`): calcula a razão WCAG de todos os tokens de texto sobre os fundos e impede `--faint` como cor de texto.
  - Sem axe-core, para não depender de outro pacote.
  - O teste de mutação confirmou que ele pega a regressão.

### Testes de ponta a ponta
- **Playwright** (`@playwright/test`, versão fixa) como **única dependência do projeto, só de desenvolvimento**. Nada dele vai para produção, e `npm start` continua sem `npm install`.
- `playwright.config.js` sobe o servidor de verdade com o banco em memória (`DB_FILE=:memory:`) na porta 3100.
- **7 testes** em `e2e/app.spec.js`:
  - Cadastro, tarefa, QUICK, edição e recarregar a página.
  - XSS que não executa.
  - Hábito que aparece no painel.
  - Histórico e download do JSON.
  - Cookie HttpOnly/Strict e nada no `localStorage`.
  - Teclado ("Pular para o conteúdo").
  - Celular sem rolagem horizontal.
- Qualquer erro de JavaScript ou violação de CSP durante um teste o faz falhar.
- **CI:** novo job `e2e (Chromium)`, que roda `npm ci`, instala o Chromium e executa `npm run test:e2e`. Em caso de falha, guarda os traces por 7 dias. Os testes de unidade e integração continuam sem instalar nada.

## Alternativas consideradas
- Dirigir o Chrome pelo DevTools Protocol sem dependência — seria reescrever um Playwright pequeno (contra KISS).
- axe-core para a auditoria — outra dependência; o teste de contraste próprio cobre o problema encontrado e o resto foi verificado à mão e nos E2E.

## Consequências
Rodar os E2E localmente exige `npm install` e `npx playwright install chromium` (~150 MB, uma vez). O job de E2E deixa o CI mais lento (~1–2 min).
