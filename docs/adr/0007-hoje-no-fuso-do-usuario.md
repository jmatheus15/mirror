# 0007 — "Hoje" no fuso do usuário; só tarefas de hoje podem mudar

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O ciclo é diário. O bug de streak original vinha de comparar horários (`Date`) em vez de datas. No servidor, "hoje" precisa ser o dia de quem usa, não o do servidor.

## Decisão
- O usuário informa o fuso IANA no cadastro (o front envia `Intl.DateTimeFormat().resolvedOptions().timeZone`); o servidor valida com `Intl`.
- O servidor calcula a data da tarefa (`AAAA-MM-DD`) no fuso do usuário. O cliente **não** escolhe a data.
- Streak e semana são calculados só com strings de data, somando e subtraindo dias em UTC.
- Só tarefas de **hoje** podem ser marcadas/desmarcadas (409 para dias passados), para não "consertar" streaks antigos.

## Consequências
Mudar de fuso exige uma rota futura de perfil. Tarefas antigas continuam no banco e contam no histórico, mas não aparecem na lista.
