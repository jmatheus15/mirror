# 0022 — Mais conquistas, com dica e baseadas na maior sequência

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Havia 4 conquistas, e a de sequência ("CONSISTÊNCIA") usava o streak **atual**: bastava quebrar a sequência para a conquista sumir. A tela também não dizia como desbloquear cada uma.

## Decisão
- 11 conquistas, todas em `ACHIEVEMENTS` (`domain/game.js`), cada uma com `hint` (como desbloquear). O front só exibe; adicionar uma conquista é adicionar uma linha.

| # | Nome | Como desbloquear |
|---|---|---|
| 01 | PRIMEIRO PASSO | Concluir 1 tarefa |
| 02 | CONSISTÊNCIA | 3 dias de sucesso seguidos |
| 03 | FOCO | Concluir 10 tarefas |
| 04 | EVOLUÇÃO | Nível 5 |
| 05 | MARATONA | 7 dias de sucesso seguidos |
| 06 | RELÂMPAGO | 10 ações rápidas (QUICK) |
| 07 | PESO PESADO | Concluir 10 tarefas pesadas |
| 08 | RITUAL | Concluir 30 tarefas de hábitos |
| 09 | INABALÁVEL | 30 dias de sucesso seguidos |
| 10 | CENTURIÃO | Concluir 100 tarefas |
| 11 | MESTRE | Nível 10 |

- As conquistas de sequência usam a **maior sequência já feita** (`longestStreak()`), também exposta no painel como `bestStreak`. Uma conquista não se perde quando o streak atual quebra.
- Continuam **derivadas** das tarefas (ADR 0005): nada é guardado. Desmarcar ou excluir tarefas pode bloquear de novo uma conquista de contagem; isso é coerente com o XP.

## Consequências
A conquista 02 pode aparecer desbloqueada para quem tinha perdido a sequência: é a correção do comportamento antigo.
