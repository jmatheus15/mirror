# 0006 — Autenticação: scrypt + token opaco Bearer

- **Status:** Aceita · armazenamento do token no navegador substituído pelo [ADR 0023](0023-sessao-em-cookie-httponly.md)
- **Data:** 2026-11-30

## Contexto
Com backend, cada pessoa precisa ver só as próprias tarefas. Testar no Postman deve ser simples.

## Decisão
- Cadastro com nome, e-mail, senha (8 a 128 caracteres) e fuso horário.
- Senha guardada com `scrypt` (N=16384, r=8, p=1, salt aleatório de 16 bytes), comparada com `timingSafeEqual`.
- Login devolve um token aleatório de 32 bytes (base64url). O banco guarda só o **SHA-256** do token, com expiração de 7 dias. Logout apaga a sessão.
- O cliente envia `Authorization: Bearer <token>`. O front guarda o token no `localStorage`.
- E-mail inexistente e senha errada devolvem a mesma resposta (401), e o login com e-mail inexistente também roda um `scrypt`, para não haver diferença de tempo.
- Cadastro com e-mail já usado devolve 409 (aceito: o cadastro é limitado pelo rate limit, o que encarece a enumeração).
- Rate limit em `/api/auth/*` por IP (padrão: 10 tentativas a cada 15 min por rota, configurável por `AUTH_RATE_LIMIT`).

## Alternativas consideradas
- JWT — não dá para revogar no logout sem uma lista de bloqueio; token opaco é mais simples.
- Cookie HttpOnly — protege o token de XSS, mas exige proteção CSRF e complica o Postman. Mitigamos XSS com CSP estrita e escape obrigatório (ADR 0010).

## Consequências
Um XSS no front conseguiria ler o token; por isso a CSP e o teste de `innerHTML` são obrigatórios. Sem recuperação de senha nesta versão.
