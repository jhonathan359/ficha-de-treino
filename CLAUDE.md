# Ficha de treino — guia para agentes

App web (PT-BR) de acompanhamento de academia. Sem build: HTML + CSS + ES modules servidos estáticos (GitHub Pages).

## Estrutura
- `index.html` — casca da página (nav, modal, timer).
- `css/app.css` — estilos. Identidade: fundo escuro `#111214`, laranja `#ff5a1f`, títulos Barlow Condensed, texto Barlow.
- `js/dados.js` — biblioteca de exercícios (`LIB`), músculos, dias e rotina padrão ABC (`DEF`).
- `js/midia.js` — animação de execução (2 quadros, Everkinetic em `assets/exercicios/`, fotos remotas do free-exercise-db como fallback). `js/video.js` — player do YouTube (links em `R.videos`).
- `js/app.js` — estado, telas (`vHoje`, `vAtivo`, `vSemana`, `vLib`, `vProg`), ações (delegação por `data-a`/`data-f`) e armazenamento.
- `js/uso.js` — contador de uso por ação (`ficha.uso`) e nível de movimento de cada ação (ver "Movimento e frequência de uso").
- `js/gestos.js` + `css/gestos.css` — gestos e transições: card que cresce até o detalhe e volta (`G.abrir`/`G.fechar`, View Transitions com fallback FLIP), metamorfose do card do dia na tela de treino (`G.metamorfose`), alça do sheet com arremesso, swipe na série (direita = ✓, esquerda = apagar com Desfazer), elástico nos scrollers internos (fora do iOS) e carrossel da semana. Só `transform`/`opacity`; consulta `nivelMovimento`.
- `js/movimento.js` + `css/movimento.css` — sistema de movimento: odômetro, cascata na troca de tela, ✓ ao salvar, antecipação no toque (`cancelarAperto()`), cortina nas imagens, modal com fundo desfocado (`#modal::before`) e mola, esqueleto + pico no fim do treino. Observa o DOM; consulta `nivelMovimento`.
- Convivência dos dois: com card de origem quem anima o sheet é o `gestos.js` (`#modal.g-dono` desliga a mola do `movimento.css`, o fundo desfocado continua); sem card vale a mola. Durante transição do `gestos.js` o `<html>` tem `.g-trans` e o `movimento.js` não faz cascata. Uma animação por elemento, nunca duas.
- `config.js` (raiz, script clássico) — os dois perfis (nome, PIN, e-mail, modo `std`/`base`), Supabase (url + anon key) e o endpoint do coach.
- `js/par.js` — o casal: perfil logado, onde os dados moram e sync (Supabase › banco do artifact do claude.ai › só o aparelho). Chaves: o primeiro perfil do aparelho (`ficha.dono`) continua em `ficha.v1`/`ficha.ativo`; o outro usa `ficha.v1.<id>`/`ficha.ativo.<id>`; o que é dos dois (semana, rotação, vídeos, exercícios próprios, vídeos enviados) fica em `ficha.par`, e `R.week`/`R.videos`/`R.custom` são os mesmos objetos de `P.par` (`aliasPar()`). Na nuvem: `cfg` (`par`, `plan_<id>`) e `logs` (treinos com `profile`, `ativo_<id>`); apagar é marca `{id,del:true}`, o mais novo (`t`) ganha. O que não chegou na nuvem fica em `ficha.fila` e vai de novo ao conectar; `ficha.ativoT.<id>` guarda quando o treino em andamento mudou (inclusive pra nenhum), pra um treino finalizado offline não voltar. `ficha.par` nasce dos dados antigos do aparelho (`t:0`) e, enquanto `t=0`, junta (não substitui) vídeos e exercícios próprios com o da nuvem. A ficha do outro que ainda não chegou é a padrão provisória (`d.padrao`) e grava com tempo baixo. Salve com `saveR()` (fichas de quem está logado), `saveP()` (o que é dos dois) ou `savePL()` (a ficha aberta no editor, que pode ser do outro).
- `js/progressao.js` — progressão automática: `sugerir(item,ex,S,modo)` → carga, séries, reps e etiqueta (`TAG`). `startPlan` grava em cada item do treino `sug` e `alvo`; `autoV` usa série anterior de hoje › `alvo` › última sessão.
- `js/login.js` (PIN ou e-mail/senha), `js/coach.js` (chat: `/api/chat` com token do Supabase ou `window.claude.use('sample')`), `js/anim.js` (boneco SVG próprio dos exercícios sem ilustração; `ligarBonecos` anima o do modal), `css/par.css`.
- `api/chat.js` (função da Vercel, chave da Anthropic só em variável de ambiente) e `supabase/schema.sql`.
- `js/pwa.js` — registro do service worker, aviso de versão nova, tela ligada no treino (Wake Lock) e backup (exportar/importar).
- `sw.js` + `manifest.webmanifest` + `icons/` — PWA. Mudou arquivo do app shell ou criou arquivo em `js/`? Inclua em `PRECACHE` e suba `VERSAO` no `sw.js`. `assets/` é cacheado sozinho (cache-first); pasta nova em `assets/exercicios/` entra também em `ILUSTRACOES` no `sw.js` (baixadas na instalação para funcionar offline). O `tests/pwa.cjs` confere as duas listas.
- `tests/smoke.cjs`, `tests/pwa.cjs`, `tests/leis.cjs`, `tests/movimento.cjs`, `tests/gestos.cjs` (toque simulado em 390px, inclui a convivência com o movimento) e `tests/par.cjs` (dois aparelhos com um Supabase falso em memória) — testes ponta a ponta com Playwright. `npm test`. O `leis.cjs` confere alvos ≥ 44px, a ação principal na metade de baixo, o número de opções da tela inicial e o tempo de resposta com CPU 4x (`tests/medir.cjs`, que também mede outra versão do app).
- `docs/` — pesquisa, backlog e relatórios de QA/UX.

## Regras
- Texto da interface em português do Brasil, informal e direto.
- Dados do usuário ficam em `localStorage` (`ficha.v1` e `ficha.ativo`). Nunca quebre dados já salvos: mantenha chaves e ids ou converta.
- Todo texto vindo de dados passa por `esc()` antes de virar HTML.
- Alvos de toque ≥ 44px, inputs com fonte 16px, animações desligadas em `prefers-reduced-motion`.
- Mídia de terceiros só com licença confirmada e crédito visível (ver `docs/pesquisa-e-backlog.md`).
- Toda mudança entra por branch + PR com o template preenchido; a CI roda `npm test`.
- Novo fluxo importante ⇒ adicione um passo em `tests/smoke.cjs` (o que depende de dois aparelhos ou da nuvem vai em `tests/par.cjs`).
- Os testes entram logados como "ele" (`tests/perfil.cjs`). Navegação: Treino · Plano (`#semana`) · Coach · Progresso; a biblioteca (`#exercicios`) abre pelo botão no fim do Plano. "Sair"/"Trocar de perfil" fica em Progresso (não soma opção na tela inicial).
- Texto vindo do `config.js` (nomes) também passa por `esc()`. Nunca ponha a chave da Anthropic no código: só na variável `ANTHROPIC_API_KEY` da Vercel. Acesso ao Supabase e ao coach é só dos e-mails do casal (`public.casal` no `schema.sql`, `CASAL_EMAILS` na Vercel): "estar logado" não basta, a anon key é pública.
- Lei de Fitts: a ação principal de cada tela fica grande e fixa na zona do polegar (`.cta-fixa` na tela inicial, `.acao-fixa` no treino, acima da navegação). Nada de link de texto como alvo: botão com ≥ 44px ou item do menu ⋯.
- Lei de Hick: poucas opções à vista. Opção nova e rara vai para um menu (⋯ do card, "Trocar treino", "Editar ficha"), não para a tela. A tela inicial tem no máximo 6 controles visíveis (teste).
- Limite de Doherty: toda ação pinta em < 100 ms e termina em < 400 ms com CPU 4x. Durante o treino use `parcial([ix,...])` (redesenha só os cards que mudaram e a barra) em vez de `render()`. Cálculos sobre o histórico passam pelo índice `hist()` (não percorra `S` a cada render). Formate números e datas com `NF`/`fmtD` (criar `toLocaleString` a cada chamada é caro). O treino em andamento é gravado depois do quadro pintado (`saveA` agrupa as escritas). "Começar treino" monta no 1º quadro só a barra e o 1º card (`render.lote` → `vAtivo(n)`); o resto entra no quadro seguinte com `data-lote` (o `movimento.js` não faz cascata nele; `content-visibility:auto` no CSS). As miniaturas do treino nascem com `data-src` e só ganham o `src` quando chegam perto da tela (`soltarMiniaturas`, IntersectionObserver). Nada de imagem em data-URI que apareça no 1º quadro sem estar aquecida (ver `aquecerIcones` no `movimento.js`), e em código que lê e escreve layout leia tudo antes de escrever. O `inert` do fundo do modal entra um quadro depois de abrir (`inerte()`), porque recalcula o estilo da página toda.

## Movimento e frequência de uso (`js/uso.js`)
Regra: o que a pessoa mais usa abre na hora, sem animação; quanto mais usa, menos aquilo mexe.
- Conte a ação quando ela acontece: `registrar('modal')`. Ações já contadas no app: `aba`, `modal`, `trocar`, `menu`, `finalizar`, `comecar`, `serie`, `stepper` (e `aba-<nome>` para saber a aba preferida).
- Antes de animar a ação X, consulte `nivelMovimento('X')`: `'cheio'` (< 5 usos), `'curto'` (5 a 29: encurte para ~1/3 do tempo), `'nenhum'` (30+ usos, `prefers-reduced-motion` ou ação de treino). `serie` e `stepper` são SEMPRE `'nenhum'`.
- No CSS, use o atributo no `<html>`: `html[data-mov-modal=curto] #modal .bx{animation-duration:.1s}` / `html[data-mov-modal=nenhum] #modal .bx{animation:none}`. Ação nova com animação? Inclua em `ACOES` no `uso.js` para ganhar o atributo `data-mov-<acao>`.
- Abertura do app: com treino em andamento abre direto nele, sem transição; sem endereço (#), abre a aba mais usada (`abaPreferida`).
