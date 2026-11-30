# 0024 — Fontes locais e PWA

- **Status:** Aceita · complementa o [ADR 0010](0010-css-proprio-e-csp.md)
- **Data:** 2026-11-30

## Contexto
As fontes vinham do Google Fonts: cada visita avisava o Google, e a CSP precisava liberar dois domínios externos. A Fase 3 também pediu que o app pudesse ser instalado e aberto sem internet.

## Decisão

### Fontes locais
- Inter e JetBrains Mono em `.woff2` dentro de `frontend/fonts/`. São os mesmos arquivos que o Google servia: fontes **variáveis**, um arquivo por família cobrindo os pesos 400–700, subconjunto latino (inclui os acentos do português). Juntas têm ~80 KB.
- `@font-face` em `tokens.css` com `font-display: swap`; a Inter tem `preload` no `index.html`.
- Licença OFL 1.1 registrada em `frontend/fonts/README.md`.
- **CSP sem nenhum host externo:** `style-src`, `font-src` e `img-src` só `'self'`. Há teste garantindo que a CSP não tem `http(s):` nem `data:`, e que o `index.html` não tem URLs externas.

### PWA
- `manifest.webmanifest` (nome, cores, `display: standalone`, ícone SVG) e `sw.js` na raiz do front.
- Estratégia do service worker: **rede primeiro** para os arquivos do site, guardando uma cópia. Sem rede, usa a cópia e, para páginas, cai no app, que mostra "Sem conexão com o servidor". Assim nunca há versão velha presa no cache.
- **`/api` nunca passa pelo cache:** são dados pessoais e precisam estar atualizados.
- O app funciona igual sem service worker; o registro falha em silêncio.
- Sem rede ao abrir, a página vai para o painel, que mostra o erro de conexão, em vez de mandar para o login.

## Alternativas consideradas
- Cache-first no service worker — abre mais rápido, mas exige versionar o cache a cada deploy para não servir arquivos antigos.
- Funcionar offline também para os dados (fila de ações) — complexidade alta para pouco ganho num app pessoal.
- Ícones PNG de vários tamanhos — o SVG com `sizes: any` atende os navegadores atuais.

## Consequências
Para trocar de fonte é preciso baixar o arquivo novo para `frontend/fonts/`. Offline, a interface abre, mas nada pode ser criado ou concluído até a conexão voltar.
