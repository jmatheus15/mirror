# Regras de segurança

## Regra de ouro
**Toda funcionalidade nova vem com teste de regressão.** Todo endpoint novo ganha casos em `backend/test/security/` cobrindo, no mínimo: sem token (401), token de outro usuário (404, nunca 403 com dados), campos extras (400), payload inválido (400) e injeção (SQL/XSS tratados como texto).

## Backend
- SQL **somente** com `prepare(...)` e parâmetros `?`. Nunca concatenar valores em SQL.
- Validar toda entrada com `validate(body, schema)`: tipos, tamanhos, enums e **rejeitar campos desconhecidos** (mass assignment).
- Recurso de outro usuário responde **404** (não revela que existe).
- Senhas: `scrypt` com salt aleatório; comparar com `timingSafeEqual`. Nunca logar senha ou token.
- Tokens: aleatórios (32 bytes), guardados no banco só como hash SHA-256, com expiração.
- No navegador, a sessão vai só no cookie `mirror_session` (HttpOnly, SameSite=Strict, Path=/api). Escrita com cookie exige `Origin` igual ao `Host` (CSRF). Nunca guardar token em `localStorage`.
- CSP sem nenhum host externo (fontes e estilos locais). Não adicionar CDN.
- Login e cadastro com rate limit. Mensagem de erro de login igual para e-mail inexistente e senha errada.
- Erros 500 nunca devolvem stack trace nem mensagem interna.
- Limite de corpo da requisição (10 KB) e `Content-Type: application/json` obrigatório em POST/PATCH.
- Headers em toda resposta: CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`; `Cache-Control: no-store` na API.
- Arquivos estáticos: resolver o caminho e garantir que fica dentro de `frontend/` (path traversal).

## Frontend
- HTML só pelo template `html\`...\`` (escapa tudo). `innerHTML` só dentro de `BaseElement.render` — há um teste que garante isso.
- Nada de `eval`, `new Function`, `onclick=` inline ou scripts de CDN (a CSP bloqueia).
- O front não decide XP, nível nem streak: só mostra o que a API devolve.

## Suíte de ataques (rodar com `npm run test:security`)
SQL injection · XSS armazenado · IDOR · auth quebrada · força bruta · enumeração de usuários · senha fraca · mass assignment · payload gigante · JSON malformado · Content-Type errado · prototype pollution · path traversal · headers/clickjacking · CORS · método não permitido.
