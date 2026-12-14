# Ficha de treino — guia para agentes

App web (PT-BR) de acompanhamento de academia. Sem build: HTML + CSS + ES modules servidos estáticos (GitHub Pages).

## Estrutura
- `index.html` — casca da página (nav, modal, timer).
- `css/app.css` — estilos. Identidade: fundo escuro `#111214`, laranja `#ff5a1f`, títulos Barlow Condensed, texto Barlow.
- `js/dados.js` — biblioteca de exercícios (`LIB`), músculos, dias e rotina padrão ABC (`DEF`).
- `js/midia.js` — animação de execução (2 quadros, Everkinetic em `assets/exercicios/`, fotos remotas do free-exercise-db como fallback). `js/video.js` — player do YouTube (links em `R.videos`).
- `js/app.js` — estado, telas (`vHoje`, `vAtivo`, `vSemana`, `vLib`, `vProg`), ações (delegação por `data-a`/`data-f`) e armazenamento.
- `js/pwa.js` — registro do service worker, aviso de versão nova, tela ligada no treino (Wake Lock) e backup (exportar/importar).
- `sw.js` + `manifest.webmanifest` + `icons/` — PWA. Mudou arquivo do app shell ou criou arquivo em `js/`? Inclua em `PRECACHE` e suba `VERSAO` no `sw.js`. `assets/` é cacheado sozinho (cache-first); pasta nova em `assets/exercicios/` entra também em `ILUSTRACOES` no `sw.js` (baixadas na instalação para funcionar offline). O `tests/pwa.cjs` confere as duas listas.
- `tests/smoke.cjs` e `tests/pwa.cjs` — testes ponta a ponta com Playwright. `npm test`.
- `docs/` — pesquisa, backlog e relatórios de QA/UX.

## Regras
- Texto da interface em português do Brasil, informal e direto.
- Dados do usuário ficam em `localStorage` (`ficha.v1` e `ficha.ativo`). Nunca quebre dados já salvos: mantenha chaves e ids ou converta.
- Todo texto vindo de dados passa por `esc()` antes de virar HTML.
- Alvos de toque ≥ 44px, inputs com fonte 16px, animações desligadas em `prefers-reduced-motion`.
- Mídia de terceiros só com licença confirmada e crédito visível (ver `docs/pesquisa-e-backlog.md`).
- Toda mudança entra por branch + PR com o template preenchido; a CI roda `npm test`.
- Novo fluxo importante ⇒ adicione um passo em `tests/smoke.cjs`.
