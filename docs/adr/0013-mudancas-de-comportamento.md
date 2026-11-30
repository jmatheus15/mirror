# 0013 — Mudanças de comportamento em relação à versão original

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Ao mover as regras para o servidor (ADR 0005), alguns comportamentos antigos eram bugs ou código morto.

## Decisão
| Antes | Agora | Motivo |
|---|---|---|
| `markNotDone()` existia sem botão | Removida | Código morto (KISS) |
| "Metas alcançadas" sempre 0 | Nº de dias de sucesso | Bug; agora derivado |
| Desmarcar não descia de nível | Nível derivado do XP total | Bug |
| Streak podia zerar à tarde | Conta até ontem enquanto hoje está aberto | Bug (ADR 0007) |
| Excluir tarefa concluída mantinha o XP | Excluir remove a tarefa e o XP dela | Estado derivado; evita "farmar" XP criando e apagando |
| Dia sem sucesso só aparecia se já tivesse sido marcado | Todo dia passado com tarefa pendente aparece como "não fechado" | Derivado das tarefas |
| Dados no navegador | Dados por conta, no servidor | Persistência e segurança |

## Consequências
Usuários da versão antiga não têm migração automática do `localStorage` (não havia contas). Registrado em `docs/DOCUMENTACAO.md`.
