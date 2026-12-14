# Ficha de treino: pesquisa de produto e backlog

Data: 14/12/2026 · Escopo: app atual em `index.html` (arquivo único). Esta pesquisa não alterou esse arquivo.

## 0. Resumo executivo

- **O que já temos e é forte:** registro rápido de série (kg/reps com o valor anterior ao lado), progressão dupla sugerida, timer de descanso, rotina semanal A/B/C, 1RM estimado e séries por músculo. Funciona sem login e salva na conta quando há sincronização. Isso é o "núcleo" que Hevy e Strong vendem.
- **Lacuna mais visível:** mostrar a execução do exercício dentro do app. Hoje o app manda para uma busca no YouTube numa nova aba. Todos os concorrentes mostram imagem, GIF ou vídeo dentro da tela do exercício.
- **Mídia livre para usar:**
  - **Everkinetic** (`github.com/everkinetic/data`): ilustrações SVG/PNG de dois quadros (relaxamento e tensão), licença **CC BY-SA 4.0**. É a opção juridicamente limpa. Cobre 26 dos nossos 30 exercícios, 21 deles com correspondência exata.
  - **free-exercise-db** (`yuhonas`): os dados JSON são de domínio público (Unlicense) e cobrem os 30 exercícios com fotos de início e fim. Mas o próprio README avisa que **as imagens NÃO têm licença garantida**. A issue #13 continua aberta, e conferi que as fotos trazem a marca "Bodybuilding.com" na roupa do modelo. **Não usar essas fotos em produção pública** sem resolver os direitos.
- **YouTube:** embutir por **ID curado** em `https://www.youtube-nocookie.com/embed/ID`. A busca embutida (`listType=search`) foi descontinuada em 15/11/2020, e a alternativa oficial (Data API `search.list`) exige chave. Estratégia: ID curado por exercício, mais um campo para o usuário colar o link dele (que já existe), mais o link de busca externo como último recurso.
- **P0 do backlog:** mídia de execução com Everkinetic e atribuição; player YouTube embutido com links colados pelo usuário e IDs curados; PWA instalável e offline; ajustes de UX do registro de série (aquecimento, teclado numérico, "repetir anterior", descanso automático com vibração).

---

## 1. Concorrentes: o que fazem de melhor e do que os usuários reclamam

> Fontes: sites dos produtos, lojas de apps e comparativos de 2026. Vários comparativos são publicados por concorrentes (Jefit, Boostcamp, Setgraph), então os rankings são viés e servem só como pista. A ideia é se inspirar, não copiar.

| App | Melhor em | Reclamações recorrentes | Inspiração para nós |
|---|---|---|---|
| **Hevy** | Registro rápido; mostra a série anterior; marca séries de aquecimento, drop e falha; timer automático; plano gratuito generoso; parte social (feed, curtidas); preço baixo (cerca de US$ 2,99/mês ou US$ 74,99 vitalício) | Parte social deixa o app mais complexo e com bugs ocasionais; não monta treino sozinho (programação manual) | Tipos de série (W/D/F), "copiar treino anterior", resumo pós-treino que dá para compartilhar |
| **Strong** | Registrador minimalista, rápido e confiável offline; calculadora de anilhas; foco em progressão | Recursos básicos atrás do PRO (calculadora de anilhas, rotinas ilimitadas); queixas sobre o ritmo de desenvolvimento; relatos isolados de perda de dados em históricos grandes | Calculadora de anilhas; interface "sem atrito"; exportar CSV como garantia de que os dados são do usuário |
| **Fitbod** | Gera o treino automaticamente a partir da recuperação muscular e do equipamento disponível; mapa de fadiga muscular | Pago depois de 3 treinos (cerca de US$ 15,99/mês); treinos "genéricos" ou "aleatórios" no começo; reclamações de cobrança e suporte; método do algoritmo não documentado | Mapa de "músculos descansados" usando os dados que já temos (séries por músculo e data); sugestão de exercício substituto quando o aparelho está ocupado |
| **JEFIT** | Biblioteca enorme com animações; muitas análises; planos prontos | Versão grátis com anúncios; interface poluída ("bloat"); planos bons só no Elite | Biblioteca com filtro por músculo e equipamento; evitar poluição visual |
| **SmartGym** | App do Apple Watch independente do iPhone; integração com Saúde/Strava; rotinas por IA; rascunho de rotina | Grátis muito limitado (2 rotinas, 3 treinos); UI fraca segundo parte dos usuários; bugs de sincronia relógio-celular | Salvar rascunho automaticamente; usar o dispositivo durante o treino com o mínimo de toques |
| **MuscleWiki** | Mapa do corpo clicável para achar exercícios; mais de 700 exercícios com vídeo; biblioteca funciona offline; calculadoras (1RM, macros) | Usuários pedem mais variações; parte do conteúdo foi para assinatura | **Mapa corporal** como filtro da biblioteca; mídia de execução em loop curto e mudo |
| **MFIT Personal** (BR) | Ecossistema personal + aluno: anamnese, avaliação física, prescrição, feedback do aluno, cobrança. Nota alta na App Store BR | O aluno depende do personal (o app é do profissional); queixas sobre cobrança e suporte no Reclame Aqui (nota 7,4/10 em 2026) | "Ficha" no vocabulário brasileiro; o aluno dá **feedback por treino** (esforço ou dor); importar ou compartilhar uma ficha de um professor |
| **Tecnofit** (BR) | App do aluno ligado à academia: ficha, registro de carga, avaliação física, frequência, contrato; biblioteca com mais de 600 exercícios com vídeo | Login preso à academia (e-mail + CPF); sem uso independente | Vídeo demonstrativo junto da ficha; frequência e sequência de treinos |

**Padrões que aparecem em todos:** (1) mídia de execução dentro do app; (2) série anterior visível; (3) timer automático; (4) tipos de série; (5) gráficos por exercício e recordes pessoais; (6) offline confiável. **Dores que se repetem:** paywall agressivo, anúncios, inchaço de recursos, perda ou sincronia de dados e cobrança. Nossa diferenciação: grátis, sem anúncio, em PT-BR, offline, simples e com os dados exportáveis.

---

## 2. Mídia de execução: fontes livres, licenças e decisão

### 2.1 Restrições de rede verificadas nesta sessão
- `raw.githubusercontent.com` e `github.com` (via git) estão acessíveis.
- **`cdn.jsdelivr.net` foi BLOQUEADO pelo proxy desta sessão** (HTTP 403), apesar de constar como liberado no pedido. Mesmo assim o jsDelivr segue sendo a opção de produção recomendada pelo free-exercise-db. Recomendação: usar URLs de `raw.githubusercontent.com` **fixadas em commit SHA**, ou melhor, **copiar os arquivos para o nosso repositório** (veja 2.5).
- `wger.de`, `developers.google.com` e `youtube.com` não estão acessíveis daqui.

### 2.2 yuhonas/free-exercise-db
- **Licença dos dados (JSON):** Unlicense (domínio público). Confirmado no `LICENSE` e no README.
- **Licença das imagens:** **não garantida.** Texto do README: *"Exercise Images: These images were originally sourced from an upstream project. Do not assume they are public domain; review copyright ownership before using them in commercial or public-facing projects"*. A issue #13 ("images has copyright?") está **aberta**. O mantenedor cogita trocar as fotos por placeholders ou migrar para o gymvisual.com (comentários de agosto e dezembro de 2026). Existe uma branch `implement_fallback_placeholders_images`, ou seja, **as fotos podem sumir do `main`**.
- **Verificação própria:** a foto `Barbell_Full_Squat/1.jpg` mostra o logotipo "Bodybuilding.com" na camiseta do modelo. Fortíssimo indício de material com copyright de terceiros.
- **Formato:** `dist/exercises.json` tem 887 exercícios, cada um com `id`, `name`, `force`, `level`, `mechanic`, `equipment`, `primaryMuscles[]`, `secondaryMuscles[]`, `instructions[]`, `category` e `images[]`.
- **Imagens:** quase todos têm 2 imagens (`<id>/0.jpg` = início, `<id>/1.jpg` = fim), JPEG 850×567. Alternar entre as duas dá a "animação".
- **URL:** `https://raw.githubusercontent.com/yuhonas/free-exercise-db/<ref>/exercises/<id>/<n>.jpg`. Usei o commit `1970b4a8326c2e2f65d289aca7f9b7420fddf48e` (HEAD do `main` hoje). **As 60 URLs do mapeamento responderam HTTP 200 com image/jpeg.**
- **Uso recomendado:** os **dados** (nomes, músculos, instruções em inglês) podem ser usados livremente. As **fotos** ficam só em ambiente de desenvolvimento ou protótipo, nunca no padrão de produção.

### 2.3 Everkinetic (github.com/everkinetic/data): **recomendada**
- **Licença:** `LICENSE.md` e `package.json` dizem **CC BY-SA 4.0** (Attribution-ShareAlike). As mesmas ilustrações estão no Wikimedia Commons e são usadas por projetos como o opentraining.
- **Obrigações:** dar crédito ("Ilustrações: Everkinetic, CC BY-SA 4.0", com link) e, **se modificarmos as imagens** (recolorir o traço para o tema escuro, por exemplo), distribuir as imagens modificadas sob CC BY-SA. Isso **não** obriga a abrir o código do app (as imagens são uma obra separada). Inverter a cor só via CSS (`filter: invert(1)`), sem alterar o arquivo, é o caminho mais simples.
- **Formato:** `dist/exercises.json` tem 289 exercícios (`id` "0042", `name`, `title`, `primary[]`, `secondary[]`, `equipment[]`, `steps[]`, `tips[]`, `svg[]`, `png[]`). As imagens são `dist/svg/<id>-relaxation.svg` e `<id>-tension.svg`, ilustração em traço preto sobre fundo branco (PNG de 996×856). São dois quadros por exercício, ideais para alternar como animação.
- **URL:** `https://raw.githubusercontent.com/everkinetic/data/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/<id>-relaxation.svg`. Repositório sem commits desde fevereiro de 2022 (estável). **As 52 URLs mapeadas responderam HTTP 200.**
- **Cobertura dos nossos 30 exercícios:** 21 exatos, 5 aproximados (remada curvada com pegada supinada, desenvolvimento unilateral, stiff mostrado como romeno, prancha lateral no lugar da frontal) e **4 sem imagem** (puxada frontal, remada unilateral, face pull, elevação pélvica).

### 2.4 Outras bases
| Fonte | Licença das imagens | Veredito |
|---|---|---|
| **wger** (wger.de) | Código AGPL-3.0; dados e imagens "Creative Commons, veja cada entrada" (licença por imagem, em geral CC BY-SA, com autor no campo da API) | Bom complemento (tem foto e vídeo de comunidade), mas o host não está acessível nesta rede e a licença precisa ser lida imagem por imagem. Para P1/P2: script offline que baixa as imagens com licença compatível e grava o crédito por arquivo. |
| **ExerciseDB / exercisedb-api** e **hasaneyldrm/exercises-dataset** | GIFs da GymVisual, **proprietários**. O NOTICE do dataset diz que são "property of Gym visual … redistributed with permission" | **Não usar.** |
| **wrkout/exercises.json** | Origem do free-exercise-db, mesma situação das fotos | Não usar as fotos. |
| **Wikimedia Commons** (categoria Everkinetic) | CC BY-SA | Mesmo conteúdo do Everkinetic. |
| **RepDB** e similares | Licença própria, uso comercial com atribuição, imagens melhores pagas | Avaliar só se precisarmos de fotos realistas. |

### 2.5 Decisão de mídia (proposta)
1. **Padrão:** Everkinetic. Copiar os SVGs dos exercícios mapeados para `assets/exec/<nosso_id>-0.svg` e `-1.svg` (cerca de 28 KB cada, cerca de 1,4 MB no total, ou bem menos com minificação via SVGO) para funcionar **offline** no PWA e não depender de CDN. Animação: alternar os dois quadros a cada cerca de 900 ms, com pausa ao tocar e respeitando `prefers-reduced-motion`. No tema escuro, colocar a ilustração num "cartão claro" ou usar `filter: invert(1)` no CSS.
2. **Sem cobertura (4 exercícios) e exercícios personalizados:** mostrar o vídeo (curado ou colado pelo usuário) e, sem vídeo, um placeholder com o grupo muscular.
3. **free-exercise-db:** usar só os **metadados** (músculos secundários, nível, mecânica) para enriquecer a biblioteca. As fotos ficam fora, a menos que a issue #13 se resolva com licença clara.
4. **Créditos:** página ou modal "Créditos e licenças" com Everkinetic (CC BY-SA 4.0) e as fontes de dados.

### 2.6 Mapeamento dos 30 exercícios
Arquivo: `docs/mapa-midia.json`. Formato: `{nosso_id: {fedb_id, imagens[início, fim], fedb_nome, fedb_confianca, everkinetic:{id, nome, confianca, imagens[relaxamento, tensão]}}}`. Todos os nomes foram conferidos no JSON baixado.

| nosso_id | free-exercise-db (`fedb_id`) | Everkinetic |
|---|---|---|
| supino | Barbell_Bench_Press_-_Medium_Grip | 0042 bench-press |
| supino-incl-h | Incline_Dumbbell_Press | 0061 dumbbell-incline-bench-press |
| crucifixo | Dumbbell_Flyes | 0056 dumbbell-flys |
| crossover | Cable_Crossover | 0048 cable-crossover |
| flexao | Pushups | 0077 push-ups |
| puxada | Wide-Grip_Lat_Pulldown | (sem imagem) |
| remada-curvada | Bent_Over_Barbell_Row | 0026 reverse-grip (aprox.) |
| remada-baixa | Seated_Cable_Rows | 0025 seated-cable-rows |
| remada-unil | One-Arm_Dumbbell_Row | (não existe) |
| barra-fixa | Pullups | 0087 pull-ups |
| terra | Barbell_Deadlift | 0099 barbell-dead-lifts |
| desenvolvimento | Dumbbell_Shoulder_Press | 0038 one-arm (aprox.) |
| elevacao-lat | Side_Lateral_Raise | 0018 lateral-dumbbell-raises |
| face-pull | Face_Pull | (não existe) |
| rosca-direta | Barbell_Curl | 0211 biceps-curls-with-barbell |
| rosca-alt | Dumbbell_Alternate_Bicep_Curl | 0223 alternating-biceps-curl |
| rosca-martelo | Hammer_Curls | 0227 biceps-hammer-curl |
| triceps-polia | Triceps_Pushdown_-_Rope_Attachment | 0206 pushdown-with-rope |
| triceps-frances | Seated_Triceps_Press (aprox.) | 0194 seated-triceps-press |
| mergulho | Dips_-_Triceps_Version | 0172 tricep-dips-body-weight |
| agachamento | Barbell_Full_Squat | 0122 barbell-squat |
| leg-press | Leg_Press | 0127 leg-press |
| extensora | Leg_Extensions | 0142 leg-extensions |
| flexora | Lying_Leg_Curls | 0117 lying-leg-curl-machine |
| stiff | Stiff-Legged_Barbell_Deadlift | 0118 romanian-dead-lift (aprox.) |
| afundo | Dumbbell_Lunges | 0115 dumbbell-lunges |
| hip-thrust | Barbell_Hip_Thrust | (não existe) |
| panturrilha | Standing_Calf_Raises | 0282 standing-calf-raises-machine |
| prancha | Plank | 0113 side-plank (aprox.) |
| abd-infra | Flat_Bench_Lying_Leg_Raise | 0021 flat-bench-leg-raises |

---

## 3. YouTube embutido

**Conclusões verificadas:**
- **Modo de privacidade avançada:** basta trocar o domínio, ficando `https://www.youtube-nocookie.com/embed/VIDEO_ID`. Pela documentação do YouTube, ele não grava cookies até o usuário interagir com o vídeo (não reconferi a página oficial nesta rede). Relatos apontam que ainda usa armazenamento local (`yt-remote-device-id`), então não é "zero rastreio".
- **Parâmetros úteis:** `playsinline=1` (não abre em tela cheia no iOS), `rel=0` (sugestões só do mesmo canal), `start` e `end` (recortar o trecho da execução), `mute=1`, e `loop=1&playlist=VIDEO_ID` (o loop de vídeo único **exige** `playlist` com o mesmo ID). `modestbranding`, `showinfo` e `autohide` estão **descontinuados**. Tamanho mínimo do player: 200×200 px.
- **Busca embutida:** `listType=search` foi **descontinuado**: anunciado em 13/10/2020 e em vigor desde 15/11/2020, agora retorna 4xx. Hoje `listType` aceita só `playlist` e `user_uploads`. A alternativa oficial é a Data API `search.list`, que **exige API key** e tem cota. **Não existe forma suportada de embutir resultado de busca sem chave.**
- **Erro 153 ("Video player configuration error"), relatado desde o fim de 2025:** o YouTube passou a exigir que o embed se identifique pelo cabeçalho `Referer`. É preciso garantir `referrerpolicy="strict-origin-when-cross-origin"` no `<iframe>` (e não usar `no-referrer` no documento). Em WebViews e extensões o erro pode persistir, e nesse caso o fallback é o botão "Abrir no YouTube".
- **Embed oficial recomendado:**
  ```html
  <iframe src="https://www.youtube-nocookie.com/embed/ID?playsinline=1&rel=0&start=S"
    title="Execução: Supino reto" loading="lazy"
    allow="encrypted-media; picture-in-picture; fullscreen"
    referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
  ```

**Estratégia recomendada (em camadas):**
1. **Link do usuário:** o usuário cola um link (o professor manda, por exemplo). Já existe em `R.videos[id]`. Extrair o ID de `youtu.be/ID`, `youtube.com/watch?v=ID`, `/shorts/ID`, `/embed/ID` e `/live/ID`, aceitar `t=`/`start=` e embutir. Links que não são do YouTube continuam como link externo.
2. **ID curado:** cada exercício da LIB ganha um campo `yt: {id, start?, end?, canal}`, escolhido manualmente por um humano (de preferência canais BR de educação física com boa técnica). Não dá para curar daqui porque o youtube.com está bloqueado nesta rede. É tarefa de PR separado, com checagem de que o vídeo permite incorporação.
3. **Fallback:** o link "Buscar no YouTube" (o comportamento atual) continua disponível, abrindo fora do app.
4. **Clique para carregar (facade):** mostrar a miniatura (`https://i.ytimg.com/vi/ID/hqdefault.jpg`) e só criar o iframe no toque. Isso economiza dados, evita contato com o YouTube antes do consentimento e não quebra offline. Sem conexão, mostrar só a ilustração Everkinetic.

---

## 4. Backlog priorizado

Legenda: **P0** = próximo ciclo (Must), **P1** = Should, **P2** = Could. Cada épico pode virar um PR independente. Hoje "arquivos prováveis" é quase sempre `index.html`. O épico de PWA introduz `manifest.webmanifest`, `sw.js` e `assets/`.

### Épico 1: Mídia de execução (P0)
Áreas: `index.html` (dados `LIB`: novo campo `img`; função `info()`; cards da biblioteca em `vLib()`; card do exercício no treino ativo em `vAtivo()`; CSS); novos `assets/exec/*.svg`; `docs/mapa-midia.json` como fonte.
- **US1.1 (P0):** Como aluno, quero ver a execução animada (início e fim) ao abrir um exercício, para conferir a postura sem sair do app.
  - CA: os 26 exercícios com Everkinetic mostram 2 quadros alternando (cerca de 0,9 s); tocar pausa e retoma; com `prefers-reduced-motion` aparecem os 2 quadros lado a lado, sem animação; `alt` descritivo em PT-BR; funciona offline (arquivos locais).
- **US1.2 (P0):** Como aluno, quero ver a miniatura do exercício no card durante o treino, para reconhecer o aparelho rápido.
  - CA: miniatura de até 64 px no card de `vAtivo` e na lista da biblioteca; tocar abre `info()`; carregamento `lazy`; sem imagem, aparece um ícone do grupo muscular.
- **US1.3 (P0):** Como mantenedor, preciso exibir os créditos das ilustrações.
  - CA: link "Créditos e licenças" (modal) com "Ilustrações: Everkinetic, CC BY-SA 4.0" e o link; legenda curta abaixo da animação.
- **US1.4 (P1):** Como aluno, quero indicação de que a imagem é aproximada quando não for o mesmo exercício.
  - CA: selo "variação próxima" para os 5 aproximados.
- **US1.5 (P2):** Como aluno, quero subir minha própria foto ou GIF para um exercício personalizado.

### Épico 2: Player YouTube embutido (P0)
Áreas: `index.html` (`vidUrl()`, `info()`, ação `save-v`, novo `ytId()` e `ytEmbed()`, `LIB` com campo `yt`).
- **US2.1 (P0):** Como aluno, quero assistir dentro do app ao vídeo que colei, para não perder o timer nem o registro.
  - CA: aceita `watch?v=`, `youtu.be/`, `shorts/`, `embed/` e `live/`, com `t=` ou `start=`; usa `youtube-nocookie.com/embed` com `playsinline=1&rel=0`, `referrerpolicy="strict-origin-when-cross-origin"` e proporção 16:9 responsiva; link que não é do YouTube abre externo; link inválido gera mensagem de erro amigável.
- **US2.2 (P0):** Como aluno, quero que o vídeo só carregue quando eu tocar, para economizar dados.
  - CA: facade com a miniatura de `i.ytimg.com` e botão de play; o iframe só é criado no toque; offline aparece "Sem conexão: veja a ilustração acima".
- **US2.3 (P1):** Como aluno, quero um vídeo recomendado já pronto para cada exercício padrão.
  - CA: campo `yt:{id,start,end,canal}` curado para os 30 exercícios; o vídeo do usuário tem prioridade sobre o curado; o botão "Buscar outros no YouTube" continua (externo).
- **US2.4 (P1):** Como aluno, quero recortar o trecho e repetir em loop.
  - CA: campos de início e fim (mm:ss) salvos com o link; aplica `start`, `end`, `loop=1` e `playlist=ID`.
- **US2.5 (P2):** Em caso de erro 153 ou WebView, mostrar automaticamente o botão "Abrir no YouTube".

### Épico 3: PWA instalável e offline (P0)
Áreas: novos `manifest.webmanifest`, `sw.js` e `icons/`; `<head>` do `index.html` (link do manifest, `theme-color`, `apple-touch-icon`); registro do SW; fontes Google (cache ou fonte do sistema como fallback).
- **US3.1 (P0):** Como aluno, quero instalar o app na tela inicial e abrir em tela cheia.
  - CA: manifest com `name` "Ficha de treino", `display:standalone`, `theme_color` #111214 e ícones de 192, 512 e maskable; Lighthouse aprova "installable".
- **US3.2 (P0):** Como aluno sem sinal na academia, quero abrir o app e registrar o treino.
  - CA: o SW faz precache de `index.html` e das ilustrações; o app abre em modo avião; os dados vão para o localStorage (como hoje) e sincronizam quando voltar a conexão; o indicador de sincronia mostra "Offline, salvo neste aparelho".
- **US3.3 (P1):** Manter a tela ligada durante o treino ativo (`navigator.wakeLock`), com opção para desligar.
- **US3.4 (P1):** Aviso de "nova versão disponível, toque para atualizar" quando o SW mudar.

### Épico 4: UX do registro de série (P0/P1)
Áreas: `index.html` (`vAtivo()`, tabela `.sets`, `suggest()`, `startRest()`, `beep()`, ações de série).
- **US4.1 (P0):** Como aluno, quero teclado numérico nos campos kg/reps.
  - CA: `inputmode="decimal"` para kg e `inputmode="numeric"` para reps; aceita vírgula ("22,5").
- **US4.2 (P0):** Como aluno, quero tocar em ✓ numa série vazia e repetir os valores anteriores (ou os sugeridos).
  - CA: kg/reps vazios mais ✓ preenchem com o valor anterior ou sugerido; desfazer com segundo toque.
- **US4.3 (P0):** Como aluno, quero que o descanso comece sozinho ao concluir a série, com vibração e som no fim.
  - CA: o descanso começa automaticamente ao marcar ✓; botões +15 s e −15 s; `navigator.vibrate` quando houver suporte; som desativável.
- **US4.4 (P1):** Marcar a série como aquecimento (W), drop (D) ou falha (F).
  - CA: séries de aquecimento não contam em volume, 1RM e recordes.
- **US4.5 (P1):** RPE ou RIR opcional por série e nota por exercício.
- **US4.6 (P1):** Calculadora de anilhas (barra de 20 kg configurável, anilhas disponíveis).
- **US4.7 (P2):** Superséries (agrupar 2 exercícios alternados, com descanso só ao fim do par).
- **US4.8 (P2):** Trocar o exercício por um substituto do mesmo músculo durante o treino ("aparelho ocupado").

### Épico 5: Progresso e gráficos (P1)
Áreas: `index.html` (`vProg()`, `drawChart()`, `bestFor()`, `weekDone()`, `streak()`).
- **US5.1 (P1):** Ver a evolução por exercício: 1RM estimado, maior carga e volume, por período (4, 12 e 52 semanas).
- **US5.2 (P1):** Ser avisado de recorde pessoal na hora (toast "Novo recorde!") e ver a lista de recordes.
- **US5.3 (P1):** Ver as séries semanais por músculo comparadas a uma faixa-alvo (por exemplo 10 a 20).
- **US5.4 (P2):** Mapa corporal com músculos treinados e "descansados" (inspiração Fitbod e MuscleWiki), a partir das séries e datas.
- **US5.5 (P2):** Resumo pós-treino que dá para compartilhar como imagem (duração, volume, recordes).

### Épico 6: Biblioteca de exercícios (P1)
Áreas: `index.html` (`LIB`, `vLib()`, `info()`, modal de exercício personalizado).
- **US6.1 (P1):** Filtrar por equipamento, além do músculo (dados já existem em `eq`).
- **US6.2 (P1):** Ampliar a biblioteca com mais 30 a 50 exercícios comuns no Brasil (hack, smith, pulldown com pegada neutra, cadeira abdutora e adutora, glúteo na polia), usando os metadados do free-exercise-db e as ilustrações do Everkinetic com tradução própria.
- **US6.3 (P2):** Mostrar músculos secundários e nível de dificuldade.

### Épico 7: Dados e portabilidade (P1)
Áreas: `index.html` (camada `R`/`S`, `cache()`, `cloud()`), tela de configurações.
- **US7.1 (P1):** Exportar o histórico em CSV e JSON e importar backup em JSON.
  - CA: o arquivo exportado reimporta sem perdas; aviso antes de sobrescrever.
- **US7.2 (P2):** Compartilhar uma ficha (rotina) por link ou código e importar a ficha de um professor (inspiração MFIT e Tecnofit).
- **US7.3 (P2):** Unidade kg ou lb e incremento mínimo configurável (1 kg, 2 kg ou 2,5 kg) para a progressão.

### Épico 8: Qualidade e acessibilidade (P1, transversal)
- **US8.1:** Alvos de toque de 44 px ou mais (já há), contraste AA, `aria-live` no timer, foco preso nos modais.
- **US8.2:** Separar `index.html` em `app.js`, `data/lib.js` e `styles.css` **somente quando** o épico 3 exigir. Evitar PR grande de refatoração isolada.

### Ordem sugerida de PRs
1. Épico 4, itens P0 (pequeno, ganho imediato) · 2. Épico 1 (mídia) · 3. Épico 2 (YouTube) · 4. Épico 3 (PWA, que inclui o cache das ilustrações) · depois os P1.

---

## 5. Fontes
- free-exercise-db: README e LICENSE (raw.githubusercontent.com/yuhonas/free-exercise-db/main); issue #13: https://github.com/yuhonas/free-exercise-db/issues/13; `dist/exercises.json` baixado e conferido (887 exercícios).
- Everkinetic: https://github.com/everkinetic/data (LICENSE.md CC BY-SA 4.0, `dist/exercises.json` com 289 exercícios, conferido por clone).
- wger: README (AGPL-3.0; dados "Creative Commons, see individual entries") https://github.com/wger-project/wger
- Dataset GymVisual (não usar): https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/NOTICE.md
- YouTube: histórico de revisões da IFrame API (descontinuação de `listType=search`, 15/11/2020) https://developers.google.com/youtube/iframe_api_revision_history ; parâmetros do player https://developers.google.com/youtube/player_parameters ; erro 153 e Referer: https://til.simonwillison.net/youtube/fixing-153-embed
- Concorrentes: https://www.jefit.com/blog/fitbod-vs-strong-vs-jefit-vs-hevy ; https://www.hevyapp.com/compare/strong/ ; https://www.boostcamp.app/best/workout-apps ; https://www.trustpilot.com/review/fitbod.me ; https://apps.apple.com/app/id922744883 (SmartGym) ; https://apps.apple.com/us/app/musclewiki-app/id1096827640 ; https://apps.apple.com/BR/app/id1283273690 (MFIT) ; https://www.reclameaqui.com.br/empresa/mfit-personal/ ; https://apps.apple.com/app/id1456964677 (Tecnofit)
- Observação: parte dos comparativos é publicada por concorrentes (viés). As reclamações vêm de lojas, Trustpilot e Reclame Aqui, com amostras pequenas.
