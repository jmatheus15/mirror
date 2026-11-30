# 0008 — Backend serve o front (mesma origem), sem CORS

- **Status:** Aceita
- **Data:** 2026-11-30

## Contexto
Front e API separados em portas diferentes exigiriam CORS, que é fonte comum de falhas de configuração.

## Decisão
O mesmo servidor Node responde `/api/*` (JSON) e serve os arquivos de `frontend/` para o resto. Nenhum header `Access-Control-Allow-*` é enviado: navegadores bloqueiam leituras de outras origens. O caminho pedido é normalizado e precisa ficar dentro de `frontend/` (proteção contra path traversal).

## Consequências
Um único `npm start` sobe tudo. O GitHub Pages deixa de servir o app (ele precisa da API); hospedar exige um serviço que rode Node.
