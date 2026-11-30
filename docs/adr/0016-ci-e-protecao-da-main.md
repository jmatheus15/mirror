# 0016 — CI no GitHub Actions e proteção da `main`

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
A regra "toda funcionalidade com teste" (ADR 0011) só vale se os testes rodarem sozinhos. O repositório não tinha CI, e um PR com teste quebrado podia ser mergeado.

## Decisão
- Workflow `.github/workflows/ci.yml` roda `npm test` em todo PR e em todo push na `main`.
- Matriz Node **22** (mínimo de `engines`) e **24** (LTS atual), em Ubuntu: pega também erros de maiúscula/minúscula em caminhos, como o antigo `scriptS.js`, que passavam no Windows.
- Permissões mínimas (`contents: read`), checkout sem credenciais persistidas, timeout de 10 min, cancelamento de execuções antigas do mesmo PR.
- Proteção da `main`: os dois jobs (`test (Node 22)` e `test (Node 24)`) precisam passar para o merge; sem force push e sem apagar a branch. Revisão obrigatória **não** foi ativada: com uma só pessoa no projeto, ela bloquearia todo PR.

## Alternativas consideradas
- Fixar as actions por SHA do commit — mais seguro contra ataque de cadeia de suprimentos; fica como evolução (hoje usamos as tags `v4` oficiais do GitHub).

## Consequências
Cada PR mostra o resultado dos testes no GitHub. Commits direto na `main` passam a exigir PR.
