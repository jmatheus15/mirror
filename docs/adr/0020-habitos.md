# 0020 — Hábitos (tarefas recorrentes)

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Tarefas que se repetem (ler, treinar, beber água) precisavam ser digitadas todo dia. O streak premia consistência, então repetir é o centro do jogo.

## Decisão

### Modelo
- Um **hábito** é um modelo: `{title, effort, weekdays}`. `weekdays` são os dias da semana em que ele vale (0 = domingo … 6 = sábado); sem informar, vale todos os dias.
- Ele **gera uma tarefa comum** no dia, com `habit_id` apontando para ele. Daí em diante é uma tarefa como as outras: XP, QUICK, editar, concluir e excluir seguem as mesmas regras (DRY, sem regra especial).
- **Migração 3**: tabela `habits` e coluna `tasks.habit_id` com um **índice único parcial** `(habit_id, date)`. Gerar duas vezes no mesmo dia é impossível, mesmo com requisições simultâneas (`INSERT OR IGNORE`).

### Quando gera
- **Na primeira leitura do dia** (`GET /api/tasks` de hoje, `/api/dashboard` e `/api/history`), e não por um agendador.
  - KISS: sem processo em segundo plano.
  - Justo: dias em que a pessoa não abriu o app não ganham tarefas pendentes retroativas, que virariam "dias não fechados" sem ela ter tido chance.
- Excluir a tarefa de hoje **não** faz o hábito recriá-la (a linha excluída continua ocupando o índice único) e conta como abandono, como qualquer tarefa.
- Excluir o hábito para de gerar; as tarefas já criadas ficam, com `habit_id = NULL` (`ON DELETE SET NULL`).

### API
| Rota | Corpo | Resposta |
|---|---|---|
| `GET /api/habits` | — | `{habits[], efforts}` (o XP de cada dificuldade, para o formulário) |
| `POST /api/habits` | `{title, effort, weekdays?}` | `201 habit` · 409 acima de 20 hábitos |
| `DELETE /api/habits/:id` | — | `204` · 404 de outro usuário |

- Limite de **20 hábitos** por pessoa, para impedir abuso: cada hábito gera uma linha por dia.
- `validate()` ganhou o tipo `array`.
- `effortXp()` em `domain/game.js` é usado pelo painel e pelos hábitos (DRY).

### Front
- Página `#/habitos`. O formulário de hábito **herda do terminal de tarefas** (`HabitForm extends TaskTerminal`): o terminal ganhou pontos de extensão (`static event`, `extraFields()`, `extraValues()`), e o hábito só acrescenta o seletor de dias.
- A tarefa gerada mostra a etiqueta **HÁBITO** na lista.

## Alternativas consideradas
- Agendador diário (cron) — processo extra e falhas retroativas em dias sem uso.
- Editar hábito (`PATCH`) — deixado para depois; hoje se exclui e cria de novo.
- Tirar o bônus QUICK das tarefas de hábito — exigiria uma regra especial; mantido igual às outras tarefas.

## Consequências
Hábitos criados no meio do dia geram a tarefa de hoje na próxima leitura. A tarefa já gerada não muda se o hábito for excluído.
