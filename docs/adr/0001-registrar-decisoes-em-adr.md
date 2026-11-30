# 0001 — Registrar decisões de arquitetura em ADRs

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
O projeto vai deixar de ser um arquivo estático e ganhar backend, banco e autenticação. Sem registro, o motivo de cada escolha se perde.

## Decisão
Toda decisão de arquitetura vira um ADR curto em `docs/adr/NNNN-titulo.md` (modelo em `0000-template.md`), listado no `README.md` desta pasta. ADR aceito não é editado: uma mudança gera um ADR novo que o substitui.

## Alternativas consideradas
- Wiki ou Notion — fica longe do código e não acompanha as branches.

## Consequências
Custo de alguns minutos por decisão; ganho de histórico versionado junto com o código.
