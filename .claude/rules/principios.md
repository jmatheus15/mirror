# Princípios de código

## KISS
- A solução mais simples que funciona por completo. Sem camadas, opções ou configs "para depois".
- Preferir módulos nativos do Node e APIs da plataforma web a dependências.
- Uma função faz uma coisa; arquivos pequenos e com nome que diz o que fazem.

## DRY
- Cada regra tem **uma** fonte de verdade: valores do jogo em `backend/src/domain/game.js`, tokens visuais em `frontend/css/tokens.css`.
- Nada de contadores que duplicam o que pode ser derivado dos dados (ex.: XP, metas, abandonos vêm das tarefas).
- Validação, respostas JSON e erros HTTP passam por helpers únicos (`validate`, `sendJson`, `HttpError`).

## Herança
- Usar quando a relação é "é um": `NotFoundError` **é um** `HttpError`; `TaskListCard` **é um** `CardElement` **é um** `BaseElement`.
- A classe base guarda o comportamento comum (renderizar, emitir eventos, status HTTP); a filha só sobrescreve o que muda.
- Nunca mais de 3 níveis. Para reaproveitar algo que não é "é um", usar composição (funções).

## Atomic Design (front)
- **Átomos** (`js/atoms/`): menor peça visual — botão, rótulo, barra de progresso. Funções puras que devolvem HTML escapado.
- **Moléculas** (`js/molecules/`): átomos combinados — item de tarefa, seletor de dificuldade.
- **Organismos** (`js/organisms/`): seções com estado/eventos — cartões do painel. Web Components.
- **Templates** (`js/templates/`): layout sem dados — grade de 3 colunas.
- **Páginas** (`js/pages/`): template + dados da API.
- Um nível só usa níveis abaixo dele. CSS organizado na mesma hierarquia (`css/atoms.css`, …).

## Documentação
- Decisão de arquitetura → ADR em `docs/adr/`. Mudança de comportamento visível → atualizar `docs/DOCUMENTACAO.md`.
- Comentário só para o "porquê" que o código não mostra.
