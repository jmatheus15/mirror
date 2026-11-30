# 0011 — Segurança: teste de regressão por funcionalidade e suíte de ataques

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O dono pediu que toda funcionalidade nova tenha teste contra regressão e que a aplicação seja testada contra os principais tipos de ataque.

## Decisão
- Três níveis de teste com `node:test`: `unit/` (domínio e helpers), `integration/` (rotas da API com banco em memória) e `security/` (ataques).
- Os testes sobem o app de verdade em uma porta aleatória e fazem `fetch`, como um cliente real.
- Suíte de ataques, baseada no OWASP Top 10: SQL injection, XSS armazenado, IDOR, autenticação quebrada, força bruta, enumeração de usuários, senha fraca, mass assignment, payload gigante, JSON malformado e vazamento de stack trace, Content-Type errado, prototype pollution, path traversal, headers de segurança/clickjacking, CORS e método não permitido.
- No front: teste de escape de XSS em átomos e moléculas e teste que proíbe `innerHTML` fora de `BaseElement`.
- Regra (em `.claude/rules/seguranca.md`): funcionalidade sem teste não está pronta.

## Consequências
`npm test` precisa passar antes de qualquer merge. A suíte não substitui um pentest, mas impede que as falhas mais comuns voltem.
