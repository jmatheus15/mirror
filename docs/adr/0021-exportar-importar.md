# 0021 — Exportar e importar dados (JSON)

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Os dados estão no servidor. A pessoa precisa poder levá-los embora (portabilidade, LGPD) e restaurá-los, por exemplo depois de excluir a conta ou ao trocar de servidor.

## Decisão

### Exportar — `GET /api/me/export`
- JSON com `format: "mirror-export"`, `version: 1`, `exportedAt`, `user` (nome, e-mail, fuso), `habits` e `tasks`, **incluindo as excluídas** (elas contam como abandono).
- Enviado como anexo (`Content-Disposition: attachment; filename="mirror-AAAA-MM-DD.json"`). Nunca inclui senha, token nem ids de usuário. Os ids dos hábitos viram `ref`, só para ligar as tarefas a eles.

### Importar — `POST /api/me/import`
- **Só numa conta sem tarefas e sem hábitos** (409 caso contrário). Assim a importação nunca apaga nem mistura dados: não há "substituir" destrutivo nem duplicação ao importar duas vezes.
- **Ids sempre novos.** Importar o arquivo de outra pessoa cria cópias e não toca na conta original.
- **O arquivo não decide regras do jogo** (ADR 0005): o selo QUICK é recalculado. Datas no futuro, datas impossíveis e horários no futuro são recusados. O `user` do arquivo é só informativo.
- Validação estrita **por item**, com o índice do item no erro (ex.: `tasks[3]: Dados inválidos.`). Campos extras são recusados em todos os níveis (mass assignment). `validate()` ganhou os tipos `number` e `object`, `nullable`, e recusa entrada que não é objeto (antes, um `null` dentro de uma lista causaria erro 500).
- **Tudo ou nada:** a gravação roda numa transação (`transaction()` em `db/database.js`, agora usada também pelas migrações — DRY).
- **Limites:**
  - Corpo de até 2 MB (o resto da API continua com 10 KB).
  - Até 10.000 tarefas e 20 hábitos.
  - Rate limit igual ao do login, porque a operação é pesada.

## Alternativas consideradas
- Importar mesclando com os dados atuais — risco de duplicar ao importar duas vezes; detectar duplicatas exigiria identidade estável entre contas.
- Importar substituindo tudo — destrutivo; exigiria confirmação forte. A pessoa pode excluir a conta e criar outra.
- CSV — perde a ligação entre hábito e tarefa.

## Consequências
Para restaurar numa conta com dados, é preciso uma conta nova. Um arquivo editado à mão pode inventar dias de sucesso; como não há ranking, isso só engana a própria pessoa.
