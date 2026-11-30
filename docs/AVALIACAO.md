# Avaliação do protótipo — MIRROR

Planejamento do teste feito por integrantes de outros grupos, **sem ajuda do nosso grupo**.

**Protótipo:** https://mirror-lovat-psi.vercel.app

![QR Code para https://mirror-lovat-psi.vercel.app](qr-mirror.svg)

## Antes da sessão (grupo)

- Na Vercel, conferir `AUTH_RATE_LIMIT=300` e `API_RATE_LIMIT=5000` em Production. A sala inteira usa o mesmo Wi-Fi (mesmo IP); com os limites normais (10 e 300) os cadastros seriam bloqueados. Depois da sessão, apagar as duas variáveis e fazer Redeploy ([DEPLOY.md](DEPLOY.md)).
- Abrir o site uma vez para "acordar" a função e o banco.
- Um observador por avaliador, com esta ficha impressa e um cronômetro (celular).

## Instruções para o avaliador (ler em voz alta)

1. **Faça sozinho.** O grupo não vai dizer onde clicar. Resolva como faria em casa.
2. **Pense em voz alta.** Diga o que está procurando e o que esperava que acontecesse.
3. **Use dados de teste.** E-mail inventado (ex.: `ana.grupo3@teste.com`) e uma senha nova, de 8 caracteres ou mais. Não há confirmação por e-mail.
4. **Pode desistir.** Travou por 3 minutos? Diga "desisto" e siga para a próxima tarefa. Isso também é resultado.

## 1. Roteiro de entrevista

Objetivo: compreender **necessidades** (o problema que a pessoa tem hoje), **expectativas** (o que ela espera da solução) e **percepções** (o que achou depois de usar).

| # | Quando | Pergunta | Entende |
|---|---|---|---|
| 1 | Antes do teste | Como você organiza as tarefas do seu dia hoje? O que mais atrapalha você a cumprir o que planejou? | Necessidade |
| 2 | Antes do teste | Um app que transforma tarefas em pontos (XP), níveis e sequência de dias: o que você espera dele? | Expectativa |
| 3 | Depois do teste | O que o painel mostrou sobre o seu dia? O que ficou claro e o que ficou confuso? | Percepção |
| 4 | Depois do teste | Ganhar XP, subir de nível e manter a sequência faria você cumprir mais tarefas, ou parece distração? Por quê? | Percepção |
| 5 | Depois do teste | O MIRROR atendeu ao que você esperava? Você usaria no dia a dia? O que precisaria mudar? | Expectativa (compare com a 2) |

Anote as respostas com as palavras da pessoa.

## 2. Tarefas para teste

Leia cada tarefa exatamente como está escrita, uma de cada vez, sem dizer onde clicar.

| # | Módulo | Tarefa (como é lida) | Objetivo | Critério de sucesso | Tempo-alvo |
|---|---|---|---|---|---|
| 1 | Cadastro | Crie sua conta e entre no painel. | Ver se o primeiro acesso é simples, sem ajuda | O painel abre com o nome da pessoa no topo | até 2 min |
| 2 | Tarefas e XP | Registre 3 tarefas para hoje, uma de cada dificuldade. Depois conclua a leve e a pesada. | Ver se a pessoa entende o ciclo tarefa → XP | 2 concluídas, 1 pendente, e a pessoa diz que ganhou 120 XP | até 4 min |
| 3 | Hábitos | Crie um hábito que se repita só de segunda a sexta. | Ver se a pessoa encontra os hábitos e escolhe os dias | O hábito aparece na lista como "DIAS ÚTEIS" | até 3 min |
| 4 | Histórico | Descubra quantas tarefas você concluiu hoje e qual foi o seu foco do dia, em porcentagem. | Ver se a pessoa lê os números do dia | A resposta bate com os números da tela | até 2 min |
| 5 | Perfil | Troque o seu nome e baixe uma cópia dos seus dados. | Ver se a pessoa encontra as configurações da conta | Nome novo no topo e arquivo `.json` salvo | até 3 min |

Notas para o observador (não ler para o avaliador):
- **Tarefa 2:** o XP esperado é **120**: 10 (leve) + 50 (pesada), em dobro porque foram concluídas em menos de 1 hora depois de criadas. Anote se a pessoa percebeu o dobro.
- **Tarefa 3:** em dia útil, o hábito também cria a tarefa de hoje, então a lista de tarefas ganha um item.
- **Tarefa 4:** o foco é a porcentagem de tarefas concluídas no dia; o número certo depende do que a pessoa fez antes. Confira na tela.
- **Tarefa 5:** no celular o arquivo vai para Downloads.

Total: cerca de 15 minutos de tarefas + 5 de entrevista por avaliador.

## 3. Critérios de observação

| Critério | O que observar | Como registrar |
|---|---|---|
| Tempo | Do início da tarefa até a pessoa dizer "terminei" | Minutos na ficha; comparar com o tempo-alvo |
| Conclusão | Concluiu sozinho, com dificuldade ou desistiu | **S**, **D** ou **X** |
| Erros | Cliques no lugar errado, mensagens de erro, ações desfeitas | Quantidade |
| Navegação | Parou mais de 10 s, voltou de tela, procurou um menu que não existe | Comentário |
| Dúvidas | Perguntas e comentários feitos em voz alta | A frase exata |
| Compreensão | Entendeu XP, nível e dificuldade sem explicação | Confirmar nas perguntas 3 e 4 |

## Ficha de observação (imprimir uma por avaliador)

Avaliador(a): ______________________  Grupo: ________  Aparelho: ( ) celular ( ) computador

| Tarefa | Tempo | Resultado | Erros | Dúvidas e comentários |
|---|---|---|---|---|
| 1. Conta e painel | ___ min | S · D · X | ___ | |
| 2. Três tarefas e XP | ___ min | S · D · X | ___ | |
| 3. Hábito dias úteis | ___ min | S · D · X | ___ | |
| 4. Histórico e foco | ___ min | S · D · X | ___ | |
| 5. Perfil e dados | ___ min | S · D · X | ___ | |

Resultado: **S** = concluiu sozinho · **D** = concluiu com dificuldade · **X** = desistiu.

Respostas da entrevista:

1. ______________________________________________
2. ______________________________________________
3. ______________________________________________
4. ______________________________________________
5. ______________________________________________

## Depois da sessão

- Apagar `AUTH_RATE_LIMIT` e `API_RATE_LIMIT` na Vercel e fazer Redeploy.
- Juntar as fichas: tempo médio e taxa de sucesso por tarefa, erros mais comuns e frases repetidas. O que mais travou vira item no [PLANO.md](PLANO.md).
