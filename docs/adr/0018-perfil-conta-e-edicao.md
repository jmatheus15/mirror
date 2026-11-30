# 0018 — Perfil, conta e edição de tarefas (Fase 2)

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Na v2 não dava para mudar nome, fuso ou senha, nem excluir a conta, e o título de uma tarefa só mudava apagando e criando de novo (o que contava como abandono).

## Decisão

### Rotas
| Rota | Corpo | Regras |
|---|---|---|
| `PATCH /api/me` | `{name?, timezone?}` | Ao menos um campo. E-mail não muda nesta versão |
| `PUT /api/me/password` | `{currentPassword, newPassword}` | Pede a senha atual; encerra **as outras** sessões e mantém a atual |
| `DELETE /api/me` | `{password}` | Pede a senha; exclusão **definitiva** de usuário, sessões e tarefas |
| `PATCH /api/tasks/:id` | `{title?, completed?}` | Agora também aceita `title`; ao menos um campo; só tarefas de hoje |

### Segurança
- **Reautenticação:** trocar senha e excluir conta exigem a senha, mesmo com sessão válida. Senha errada devolve **403** (`ForbiddenError`, nova filha de `HttpError`): quem chama está autenticado, mas não autorizado para aquela ação.
- As duas rotas entram no **rate limit** de autenticação, para impedir força bruta da senha atual com um token roubado.
- **Fuso horário:** trocar o fuso muda o que é "hoje" e poderia liberar a alteração de tarefas de outro dia. Por isso, só uma troca a cada 24 h. A data da última troca fica na coluna `timezone_changed_at`, criada pela **migração 2** (primeira migração real, ADR 0015). A primeira troca é livre.
- **Exclusão definitiva** (e não lógica): atende ao direito de eliminação da LGPD. O e-mail fica livre para um novo cadastro.

### DRY
- Regras de campo (nome, e-mail, senha, fuso, título) definidas uma vez e reaproveitadas entre cadastro, perfil e tarefas.
- `requireAtLeastOne()` em `http/validate.js` para todo `PATCH`.

## Alternativas consideradas
- `POST /api/me/delete` em vez de `DELETE` com corpo — `DELETE` com JSON é válido em HTTP e mantém a API REST.
- Trocar o e-mail — exigiria confirmar o e-mail novo, e o app ainda não envia e-mails.
- Bloquear qualquer troca de fuso — impediria quem se muda de cidade.

## Consequências
Excluir a conta não tem volta. O front pede confirmação e a senha antes.
