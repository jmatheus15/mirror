# 0005 — Regras de jogo no servidor e estado derivado das tarefas

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Na versão original, XP, nível, streak e estatísticas eram calculados e guardados no navegador. Isso permitia trapaça e criava bugs de dessincronia: "Metas alcançadas" nunca subia e desmarcar uma tarefa depois de subir de nível não descia o nível.

## Decisão
1. As regras vivem em `backend/src/domain/game.js`, como funções puras testadas.
2. **A tabela `tasks` é a única fonte de verdade.** Nada de contadores guardados:
   - XP total = soma do XP ganho das tarefas concluídas (base × 2 se QUICK).
   - Nível = derivado do XP total (passar do nível N custa N × 150).
   - Dia de sucesso = dia com ao menos uma tarefa e todas concluídas.
   - Streak = dias de sucesso seguidos até hoje (ou até ontem, se hoje ainda está aberto).
   - Metas alcançadas = total de dias de sucesso.
   - Ações rápidas = tarefas concluídas com selo QUICK.
   - Abandonadas = tarefas excluídas enquanto pendentes.
3. O front recebe tudo pronto de `GET /api/dashboard` e só exibe.

## Alternativas consideradas
- Guardar contadores na tabela `users` — rápido, mas volta ao problema de dessincronia (contra DRY).

## Consequências
Cada painel recalcula a partir das tarefas do usuário. Para uso pessoal (centenas de tarefas) é instantâneo; se crescer, criar uma tabela de resumo por dia (anotado no código como `shortcut:`).
