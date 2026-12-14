# Ficha de treino: QA funcional e auditoria de UX

Data: 14/12/2026 · Arquivo avaliado: `index.html` (440 linhas, sem alterações)
Ferramenta: Playwright/Chromium, viewports 360×740, 390×844 (touch), 720×1000 e 1280×900, deviceScaleFactor 1.
Scripts usados: `/tmp/claude-0/s/496915592328/scratchpad/qa/t1.js` … `t5.js` (fluxos, semana/exercícios/progresso, responsivo, barra fixa e preenchimento automático).

## Resumo

- **Console:** nenhum erro de JS nem `pageerror` em todos os fluxos. A única dependência externa é a fonte do Google Fonts; sem internet (o que é comum na academia), o app cai para a fonte do sistema.
- **Overflow horizontal:** não há em 360, 390, 720 nem 1280 px. O `overflow-x:clip` no `body` também esconderia um overflow, mas a varredura por elemento não encontrou nenhum.
- **Persistência:** ao recarregar no meio do treino, cargas, reps, séries marcadas, anotação e cronômetro do treino continuam lá. O **timer de descanso se perde**.
- **Números:** volume, 1RM (Epley) e formatação pt-BR com milhar e vírgula estão corretos nos casos testados: 1.002,5 kg, 1.269,8, volume 10.755 kg e 1.060 kg conferidos à mão. Os problemas estão na **entrada** de dados (preenchimento automático) e em detalhes de exibição.
- **Bugs encontrados:** 3 de severidade alta, 9 média e 18 baixa (tabela abaixo).

---

## Status das correções (branch `fix/qa-e-registro`)

As linhas citadas abaixo são da versão de arquivo único; hoje o código está em `js/app.js` e `css/app.css`. ✅ = corrigido e, quando faz sentido, coberto por `tests/smoke.cjs`.

| # | Sev. | Status | Como ficou |
|---|---|---|---|
| B1 | Alta | ✅ | ✓ em série vazia usa a série anterior **de hoje**, depois a mesma série da última sessão. Sem carga (e o exercício não é de peso corporal), não grava: foca o campo kg e avisa. Reps nunca vêm do topo da faixa. Séries antigas com 0 kg (do bug) ficam no histórico, mas não são usadas no preenchimento. Teste: 80 × 8 → ✓ na série 2 vazia = 80 × 8 |
| B2 | Alta | ✅ | `body.resting` reserva espaço no fim da página enquanto o timer está aberto; o toast sobe junto |
| B3 | Alta | ✅ | Barra em uma linha (61 px em 360 e 390 px): cronômetro, nome truncado, "Exercício 2/6 · 9/22 séries", barra de progresso e "Finalizar". "Descartar treino" foi para o fim da página |
| B4 | Média | ✅ | Descanso 0 s não abre timer (e fecha o que estiver aberto) |
| B5 | Média | ✅ | Excluir exercício próprio pede confirmação, avisa em quais fichas ele está e tira de lá. O exercício fica marcado como excluído, então o histórico continua mostrando o nome. Ids órfãos antigos aparecem como "Exercício removido" |
| B6 | Média | ✅ | "− Série" mostra toast "Série 4 removida (estava feita) · Desfazer" |
| B7 | Média | ✅ | Fim do descanso salvo em `ficha.ativo` (`active.rest`) e retomado ao recarregar |
| B8 | Média | ✅ | Busca sem acento, por palavra, em nome, músculo e equipamento ("triceps", "elevacao", "peito") |
| B9 | Média | ✅ | Timer com `role=timer` (sem anúncio a cada segundo). Região `#sr` anuncia o início, e o toast (`role=status`) anuncia o fim |
| B10 | Média | ✅ | `role=dialog`, `aria-modal`, `aria-labelledby`, foco preso (Tab/Shift+Tab), fundo `inert` e sem rolagem, foco devolvido ao fechar |
| B11 | Média | ✅ | `render()` restaura o foco pelo id ou por `data-*` (↑/↓ acompanham o item movido; após ✓ o foco vai para a próxima série) |
| B12 | Média | ✅ | Nome do exercício com anel de foco e 48 px de altura |
| B13 | Baixa | ✅ | Carga e reps validadas (reps inteiras ≥ 1) |
| B14 | Baixa | ✅ | Preenchimento e steppers escrevem com vírgula ("62,5") |
| B15 | Baixa | ✅ | Duração "45 min" / "1:15 h"; cronômetro do treino vira h:mm:ss depois de 1 h |
| B16 | Baixa | ✅ | 1 rep = a própria carga. Peso corporal mostra "melhor série (reps)" e gráfico em reps. A legenda cita o teto de 15 reps |
| B17 | Baixa | ✅ | Eixo Y com milhar pt-BR |
| B18 | Baixa | ✅ | Volume abaixo de 1 t aparece em kg |
| B19 | Baixa | ✅ | "trocado" só quando a ficha escolhida é diferente da do dia |
| B20 | Baixa | ⏳ | Pendente de propósito: a validação do link de vídeo fica com a branch `feat/midia-execucao`, que reescreve esse trecho |
| B21 | Baixa | ✅ | Edição pendente é salva em `pagehide`/`visibilitychange` |
| B22 | Baixa | ✅ | Séries/descanso vazios voltam ao valor salvo; nome de ficha vazio vira "Treino X" |
| B23 | Baixa | ✅ | Em ≤ 560 px: exercício na linha inteira e Séries · Reps · Desc. alinhados abaixo |
| B24 | Baixa | ✅ | Toast embaixo (acima da nav/timer), com `role=status` |
| B25 | Baixa | ✅ | Desmarcar a série cancela o descanso dela; a última série do treino não abre descanso |
| B26 | Baixa | ✅ | "Treinos na semana" conta dias |
| B27 | Baixa | ✅ | Na tela de treino: ✓ 56×48, steppers 48, botões de série/timer 48, link "Vídeo" 48 de altura. `.sm` passou para 44 |
| B28 | Baixa | ✅ | Borda de input `--ln2` (#5b616b, ≥ 3:1) e placeholder em itálico mais apagado |
| B29 | Baixa | ✅ | Confirmações destrutivas com botão de perigo (`.dg`) |
| B30 | Baixa | Parcial | `ResizeObserver` desligado ao trocar de aba e `used` removido de `drawChart`. A linha morta `drawChart.pts=pts` ficou para não conflitar com `feat/pwa-offline`, que mexe na linha vizinha |

Melhorias de UX entregues na mesma branch: P0.1, P0.2 (série atual com borda laranja, rolagem suave até a próxima e barra de progresso), P0.3, P0.4 (sem o "Próximo:" no timer), P0.5 só a vibração (Wake Lock fica com `feat/pwa-offline`), P0.6 (steppers de 48 px, kg ±2,5 e reps ±1, segurar repete), P0.7, P1.8 (selo "Recorde!" no card e na série, vibração, confete de 24 partículas em 900 ms; com movimento reduzido, só o selo), P1.10 (Desfazer em "− Série", "Tirar exercício" e "Remover" da ficha), P1.13 (busca), P1.14, P1.15 (parcial: layout; sem arrastar) e P2.16 (transição entre abas em CSS). Toda animação está em `prefers-reduced-motion: no-preference`, com a regra global de redução.

---

## Bugs

Severidade: **Alta** = perde ou corrompe dado de treino, ou atrapalha o uso principal. **Média** = comportamento errado ou barreira de acessibilidade. **Baixa** = cosmético, borda ou inconsistência.

| # | Sev. | Bug | Passos | Esperado | Obtido | Onde (provável) |
|---|---|---|---|---|---|---|
| B1 | **Alta** | Preenchimento automático grava **0 kg** e reps que o usuário não fez | Exercício sem histórico: série 1 = 80 × 8 ✓. Toque direto no ✓ da série 2 | Série 2 herda **a série anterior de hoje** (80 × 8) ou pede a carga | Grava `{w:0, r:10}`: carga vazia vira 0 e reps vira o topo da faixa ("6-10" → 10). No treino seguinte, "Anterior" mostra `0 × 10` e o preenchimento propaga **0**. Na 2ª sessão, a série 2 recebe o valor da sessão passada (0), e não os 85 kg digitados hoje na série 1 | `click` → `case 'check'` (l. 358–360): usa `wi.placeholder` (sessão anterior, mesmo índice); `placeholder` de reps = `range(i.reps).hi` (l. 246) |
| B2 | **Alta** | Timer de descanso cobre o fim do conteúdo | Treino ativo, marque uma série e role até o fim | Dá pra ver e usar "Anotações" e "Adicionar" | `#rest` em y 703–768 cobre o textarea de anotações (652–722) a 390×844. O `padding-bottom` do body (84 px) só considera a nav | CSS l. 14 e l. 70; falta `body.resting{padding-bottom:…}` |
| B3 | **Alta** | Barra fixa do treino quebra em 2 linhas no celular | Inicie o treino A em 360 ou 390 px e role | Barra de uma linha (~60 px) | Barra de **137 px** ("Finalizar" cai sozinho para a 2ª linha porque o nome da ficha é longo). Somando nav (71) e timer (65), **273 px (32 % da tela) ficam ocupados** e sobram ~3 séries visíveis | `.bar` l. 68 (`flex-wrap:wrap`) + `vAtivo` l. 240 |
| B4 | Média | Descanso configurado em 0 s vira 90 s | Semana → descanso 0 em um exercício → treinar → ✓ | Sem timer (bi-set/superset) | Timer de 1:30 | l. 360 `startRest(i.rest||90)`; usar `i.rest ?? 90` e não chamar quando for 0 |
| B5 | Média | Excluir exercício próprio deixa referências órfãs | Crie um exercício próprio → use em uma ficha → exclua | Confirmação e aviso de "usado na ficha X", ou bloqueio | Sem confirmação. O hero mostra o id cru **"c-1797290177872 3×8-12"**, assim como o histórico e o treino. O `<select>` do editor exibe "Supino reto com barra", mas o dado continua sendo o id órfão (estado inconsistente) | `del-ex` l. 375; fallback `exById` l. 178; `exOpts` l. 252 |
| B6 | Média | "− Série" apaga série já concluída sem aviso | Marque a última série ✓ → "− Série" | Remover só série vazia, ou pedir confirmação/desfazer | Série concluída some sem aviso nem "desfazer" | `rm-set` l. 363 |
| B7 | Média | Timer de descanso não sobrevive a recarregar/descartar a aba | Marque uma série → recarregue | Timer continua de onde parou | Timer some. No celular, o navegador descarta abas em segundo plano com frequência | `rest` não é salvo em `saveA()` (l. 175, 342); `start()` l. 432 |
| B8 | Média | Busca não ignora acento nem procura por músculo | Exercícios → "triceps", "elevacao", "peito" | Encontrar "Tríceps…", "Elevação lateral", exercícios de peito | 0 resultados nos três ("Tríceps" com acento encontra 2) | `vLib` l. 266; normalizar com `normalize('NFD').replace(/\p{M}/gu,'')` e incluir `x.m`/`x.eq` |
| B9 | Média | Leitor de tela anuncia o timer a cada segundo | Leitor de tela ativo + descanso | Anunciar só início e fim (e talvez os 10 s finais) | `#rest` tem `role=status aria-live=polite` e o texto muda 1×/s | HTML l. 109; `tickRest` l. 343 |
| B10 | Média | Modal sem semântica de diálogo nem trap de foco | Abra um exercício e pressione Tab 6× | Foco preso no modal e devolvido ao gatilho ao fechar | Foco vai para a nav atrás do overlay. Sem `role=dialog`/`aria-modal`/rótulo. Ao fechar, o foco fica num botão oculto. O fundo continua rolando | `modal()`/`closeM()` l. 191–192, HTML l. 110 |
| B11 | Média | Foco perdido a cada re-render | Teclado: "+ Série", chip de filtro, ↑/↓ na ficha, trocar ficha | Foco fica no controle acionado | `document.activeElement` = `BODY` | `render()` l. 216 (substitui `innerHTML`), sem restaurar foco |
| B12 | Média | Nome do exercício (abre a execução) sem anel de foco e com alvo de 22 px | Tab até o nome do exercício no card | Contorno laranja visível | `outline-style:none` (o `all:unset` em `.ex h3 button` ganha de `button:focus-visible`); altura 22 px | CSS l. 56 |
| B13 | Baixa | Reps não numéricas aceitas | reps = "abc" → ✓ | Bloquear ou pedir número | Série marcada e salva com `r:0` | l. 360 checa só `''`; `num()` l. 183 |
| B14 | Baixa | Preenchimento automático escreve com ponto | Com histórico 62,5 → ✓ em campo vazio | "62,5" | "62.5" (o placeholder mostra "62,5") | l. 359 |
| B15 | Baixa | Duração "m:ss min" | Fim do treino / Últimos treinos / Histórico | "1 h 15 min" ou "75 min" | "75:00 min", "0:02 min" | `mmss(...)+' min'` l. 236 e 285 |
| B16 | Baixa | 1RM estimado incoerente nas bordas | Registre 100 kg × 1 / prancha | 1RM = 100; peso corporal sem "1RM 0" | 103,3 kg (Epley puro). Prancha mostra "1RM 0 / maior carga 0" e gráfico zerado. Teto de 15 reps não aparece na legenda | `e1` l. 184; `vProg` l. 276–283 |
| B17 | Baixa | Eixo Y do gráfico sem formato pt-BR | Progresso com 1RM > 1000 | "1.036" | "1036" (o cartão logo acima mostra "1.035,9") | `drawChart` l. 302 `Math.round(t)` |
| B18 | Baixa | Volume semanal some quando é pequeno | Semana com 40 kg de volume | "40 kg" ou "0,04 t" | "0 t" | l. 235 `kg(x/1000)` |
| B19 | Baixa | "· trocado" ao escolher a ficha do próprio dia | Segunda (A) → chip A | Sem o rótulo "trocado" | "Segunda · trocado" | `vHoje` l. 230 (`pick` em vez de `pick!==R.week[dow]`) |
| B20 | Baixa | Validação de URL de vídeo | Salvar "https://" e "HTTPS://youtu.be/x" | Recusar a 1ª, aceitar a 2ª | Aceita "https://" (link vazio) e recusa "HTTPS://" | l. 372 e `vidUrl` l. 188; usar `new URL()` |
| B21 | Baixa | Edição de ficha some se recarregar logo após editar | Renomear a ficha B e recarregar em < 600 ms | Nome salvo | Nome antigo (debounce sem flush) | l. 391–393; salvar em `pagehide`/`visibilitychange` |
| B22 | Baixa | Campos vazios na ficha | Séries = "" e nome da ficha = "" | Validar ou restaurar o valor | Séries salva 1 com o campo vazio. Nome vazio vira chip "A · " e hero sem título | l. 391–392, 234 |
| B23 | Baixa | Editor de ficha em ≤ 560 px desalinhado | Semana a 360 px | 1 exercício por bloco legível | "Desc. (s)" desce para a linha de baixo sob "Exercício", o input de descanso ocupa a largura da coluna do nome e o select é truncado ("Supino reto com") | CSS l. 84–85 e media l. 100 |
| B24 | Baixa | Toast cobre "Finalizar" e não é anunciado | Finalizar sem séries a 360 px | Toast fora da barra de ações, com `aria-live` | Toast (y 16–108) sobrepõe "Finalizar" (y 82–126). `#toast` sem `role`/`aria-live` | CSS l. 97, HTML l. 111 |
| B25 | Baixa | Timer na hora errada | Desmarque uma série / marque a última série do treino | Desmarcar cancela o descanso; a última série não inicia descanso | Timer continua / inicia mesmo assim | l. 360 |
| B26 | Baixa | "Treinos na semana" conta sessões, não dias | Dois treinos no mesmo dia | 1 dia | Pode chegar a "6/5" | `weekDone` l. 207, l. 229 |
| B27 | Baixa | Alvos de toque < 44 px | — | ≥ 44×44 (ideal 48 com mão suada) | −15s/+15s/Pular 43–52×36; ↑/↓ 32×36; +Série/−Série 62×36; link "Vídeo" 34×21 | `.sm` l. 22, `#rest button` |
| B28 | Baixa | Bordas de input invisíveis | — | Contraste ≥ 3:1 para o limite do controle (WCAG 1.4.11) | `--ln` sobre `--pn2` = 1,21:1, sobre o fundo = 1,50:1. Placeholder "10" cinza se confunde com valor já preenchido | `:root` l. 11, l. 23 |
| B29 | Baixa | Ação destrutiva com estilo de primária | Descartar/Excluir/Apagar | Botão de perigo, com "Cancelar" como padrão | Botão laranja primário; o foco inicial está em "Cancelar" (bom) | `ask()` l. 193 |
| B30 | Baixa | Código morto / vazamento | — | — | `drawChart.pts=pts` depois do `return` (inalcançável); `used` não usado em `drawChart`; `ResizeObserver` sobrevive à troca de aba | l. 288, 292, 307 |

Também verificado **sem bug**: trocar ficha, treino livre (vazio → toast ao finalizar), descartar com confirmação, adicionar/tirar exercício, ±15 s/pular, PR na 2ª sessão (88,7 kg = 70 × (1 + 8/30) ✓), escape de HTML em nomes e anotações (sem XSS), excluir e criar ficha (a letra é reaproveitada), resetar ABC mantendo vídeos e exercícios próprios, apagar treino (`localStorage` atualizado), Esc fecha o modal, mínimo de 1 série.

---

## Auditoria de UX durante o treino

### Como está hoje

| Tarefa | Toques atuais | Observação |
|---|---|---|
| Registrar série repetindo a anterior | **1** (✓) | Ótimo, mas só funciona se houver histórico **naquela posição**. Ver B1 |
| Registrar série com carga nova | 4–6 (campo kg → teclado → reps → teclado → fechar teclado → ✓) | O teclado cobre metade da tela e a barra fixa + timer + nav ocupam outros 32 % |
| Ajustar descanso | 1 por 15 s | OK, alvo pequeno (36 px) |
| Saber "o que faço agora" | — | Não há destaque da próxima série nem do exercício atual: tudo tem o mesmo peso visual, e o usuário precisa rolar e procurar o primeiro ✓ não marcado |
| Feedback ao concluir série | Cor de fundo da linha | Sem animação, sem vibração, sem som. O som só toca no fim do descanso, e só com a aba em primeiro plano |
| Fim do descanso | Bipe + toast | Sem `navigator.vibrate`. Em segundo plano, `setInterval` é estrangulado e o bipe pode não tocar |
| Tela apagando | — | Sem Wake Lock: a tela apaga entre séries e é preciso desbloquear o celular |
| PR | Lista de texto no modal final | Sem celebração. O 1º treino nunca mostra PR (`b>0`) |

Pontos fortes que vale manter: o ✓ autopreenche, a sugestão de progressão aparece em linguagem simples, a coluna "Anterior" está visível, o app é escuro e com bom contraste de texto (ink/bg ≥ 8:1; laranja/bg 6,0:1; texto do botão primário 6,2:1) e confirma toda ação destrutiva.

### Melhorias de UX priorizadas

#### P0: resolve dor real no meio do treino

1. **Corrigir a origem do preenchimento automático (B1).** Prioridade: valor da série anterior **de hoje**, depois a mesma série da última sessão, depois vazio. Com a carga vazia, o ✓ não deve gravar 0: ele foca o campo kg, a menos que o exercício seja de peso corporal (`eq==='Peso corporal'`). Reps automáticas só a partir de histórico real, e não do topo da faixa.
2. **Linha "série atual" em destaque + barra de progresso do treino.** A próxima série pendente ganha borda laranja e botão ✓ maior, e após o ✓ o app faz scroll suave para ela. A barra fixa ganha um progresso fino (`séries feitas / total`) e "Exercício 2 de 6". Isso resolve "o que faço agora?".
3. **Barra fixa compacta (B3).** Uma linha com cronômetro, progresso e "Finalizar". "Descartar" vai para um menu ⋯. O nome da ficha fica truncado em 1 linha. Alvo: ≤ 64 px.
4. **Timer de descanso que não cobre nada e sobrevive (B2, B7).** Reservar espaço (`body.resting{padding-bottom:calc(84px + 72px)}`) ou fundir o timer com a nav. Salvar `rest.end` no `ficha.ativo`. Botões de 48 px.
5. **Wake Lock + vibração + aviso em segundo plano.** `navigator.wakeLock.request('screen')` enquanto houver treino ativo, reativado em `visibilitychange` e com um interruptor "Manter tela ligada". `navigator.vibrate([200,100,200])` no fim do descanso e `vibrate(30)` ao concluir série. Agendar o fim do descanso por timestamp e conferir em `visibilitychange` para bipar ou vibrar ao voltar.
6. **Stepper de carga e reps.** Botões −/+ de 48 px ao lado de cada campo (passo de 2,5 kg para barra/máquina e 1 kg para halteres; reps ±1), com toque longo para repetir. O usuário evita abrir o teclado em ~80 % das séries. Manter o input editável no centro.
7. **Alvos ≥ 48 px na tela de treino (B27).** Na prática: ✓ de 56×48, nome do exercício como botão de 44 px com ícone ⓘ, "Vídeo" como botão.

#### P1: aumenta confiança e motivação

8. **Celebração de PR no momento da série**, e não só no final. Quando o `e1` da série passa o `bestFor`, aparece um selo "PR" na linha + `vibrate([40,60,40])` + confete curto (≤ 900 ms, 24 partículas em canvas). No modal final, um card de PR com antes → depois. Com `prefers-reduced-motion`, só o selo e um brilho estático.
9. **Swipe para concluir série** (arrastar a linha para a direita > 40 % = ✓, para a esquerda = desfazer), sem substituir o botão ✓, com Pointer Events e `touch-action:pan-y`. Mostra uma faixa laranja revelando "✓ Feito". Sem swipe quando `prefers-reduced-motion` estiver ativo (o botão continua funcionando).
10. **Desfazer em vez de confirmar** para ações leves (− Série, Tirar exercício, Remover item da ficha): toast "Série removida · Desfazer" por 5 s. Mantém o modal só para Descartar treino, Excluir ficha e Apagar histórico, com botão vermelho/neutro (B29).
11. **Aviso ao finalizar com séries preenchidas e não marcadas.** "3 séries têm carga mas não foram marcadas. Incluir?" Hoje elas são descartadas em silêncio (`finish` l. 330).
12. **Indicador de treino em andamento fora da aba Treino.** Ponto laranja pulsante + cronômetro no ícone "Treino" da nav, com `aria-current="page"` na aba ativa.
13. **Busca tolerante (B8)** e filtro por músculo/equipamento. Mostrar "último: 80 kg × 8" nos cards da biblioteca.
14. **Acessibilidade de diálogo e foco (B9–B12).** Usar `<dialog>` nativo com `showModal()` (trap, Esc, `::backdrop`), devolver o foco ao gatilho, restaurar o foco após `render()` pelo `data-a`+`data-ix`, deixar o timer sem `aria-live` no contador (só uma região com "Descanso iniciado: 2 min" / "Descanso acabou") e colocar `role=status` no toast.
15. **Editor de ficha mobile (B23).** Card por exercício: nome em linha inteira; abaixo, 3 steppers (Séries, Reps, Descanso); reordenar por arrastar (alça ⋮⋮) com ↑/↓ como alternativa acessível; ↑ desabilitado no primeiro item.

#### P2: polimento

16. **Transições entre abas.** Crossfade + deslocamento de 8 px (150 ms) usando View Transitions API (`document.startViewTransition(render)`) onde houver suporte; caso contrário, troca direta.
17. **PWA offline.** `manifest.json`, ícone, service worker cacheando o HTML e a fonte (ou fonte embutida/`local()`), para não depender de rede na academia.
18. **Formatação humana:** duração "1 h 15 min" (B15), volume "40 kg"/"1,2 t" (B18), eixo do gráfico com `toLocaleString` (B17), 1RM = carga quando reps = 1 (B16), e para peso corporal mostrar "melhor série: 15 reps" no lugar do 1RM.
19. **Histórico paginado** (hoje renderiza tudo) e resumo por semana.
20. **Tema de alto contraste para sol/academia clara:** `prefers-contrast: more` deixa as bordas `--ln` em `#5a606a`.

### Movimento e `prefers-reduced-motion`

Toda animação nasce dentro de `@media (prefers-reduced-motion: no-preference)`. A regra global fica:

```css
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
}
```

Em JS: `const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;`. Com essa preferência ativa, o app não roda confete, não rola sozinho (só move o foco) e não faz o loop de 2 frames: mostra o frame "fim" estático com um botão ▶.

| Micro-interação | Duração / curva | Reduzido |
|---|---|---|
| ✓ série: escala 0.9 → 1 + preenchimento laranja da esquerda pra direita na linha | 180 ms `cubic-bezier(.2,.8,.2,1)` | troca de cor instantânea |
| Contador de séries na barra de progresso | 240 ms width | instantâneo |
| Timer: anel/barra encolhendo; últimos 5 s pulsam | linear, 1 s por tick | sem pulso, só cor |
| Selo PR + confete | 900 ms | selo estático |
| Entrada do modal (sheet sobe) | 200 ms translateY(16px) → 0 | fade 0 ms |
| Troca de aba | 150 ms | nenhum |

---

## Sistema visual proposto (mesma identidade)

### Tokens

```css
:root{
  /* superfícies */
  --bg:#111214; --s1:#1b1d21; --s2:#23262b; --s3:#2c3036;
  --line:#3a3f47;          /* 1,9:1, divisórias */
  --line-strong:#5b616b;   /* ≥ 3:1 em s1/s2, borda de inputs */
  /* texto */
  --ink:#f3efe7; --ink-2:#a6aab1; --ink-3:#7d828a; /* ink-3 só ≥ 18px */
  /* marca */
  --ac:#ff5a1f; --ac-press:#e64a12; --ac-soft:#3a1f14; --ac-ink:#1a0a03; --ac-2:#ffb08f;
  /* semânticas */
  --ok:#3ccf7a; --ok-soft:#12301f; --danger:#ff4d5e; --danger-soft:#3a1418; --pr:#ffd23f;
  /* tipografia */
  --f-display:"Barlow Condensed",Barlow,system-ui,sans-serif; --f-body:Barlow,system-ui,sans-serif;
  --t-num-xl:700 44px/1 var(--f-display);  /* cronômetro, timer */
  --t-num-l:700 28px/1 var(--f-display);   /* carga/reps no stepper */
  --t-h2:700 28px/1.05 var(--f-display); --t-h3:700 21px/1.1 var(--f-display);
  --t-body:400 16px/1.5 var(--f-body); --t-label:600 13px/1.2 var(--f-body);
  font-variant-numeric: tabular-nums; /* números não "pulam" no timer */
  /* espaço, raio, alvo */
  --sp-1:4px; --sp-2:8px; --sp-3:12px; --sp-4:16px; --sp-6:24px;
  --r-s:10px; --r-m:16px; --r-l:20px; --r-pill:999px;
  --hit:48px; --hit-lg:56px;
  /* movimento */
  --ease-out:cubic-bezier(.2,.8,.2,1); --d-fast:120ms; --d-med:200ms; --d-slow:320ms;
  /* elevação */
  --sh-float:0 10px 30px #000a; --glow-ac:0 0 0 3px #ff5a1f55;
  /* layout fixo */
  --nav-h:72px; --rest-h:72px; --bar-h:64px;
}
```

### Componentes

- **ActiveBar (barra fixa do treino):** altura `--bar-h`. Esquerda: cronômetro `--t-num-l` + "Ex 2/6". Centro: barra de progresso de 4 px (`--ac` sobre `--s3`). Direita: "Finalizar" primário 48 px + menu ⋯ (Descartar, Anotações).
- **ExerciseCard:** cabeçalho com mídia (ver abaixo), nome (botão 44 px, abre o modal), chips `Peito · 4×6-10 · 120 s`, sugestão em `--ac-2` com ícone ↗. Estados `pendente | atual | concluído` (concluído recolhe para 1 linha "Supino ✓ 4 séries · 80 kg máx", com toque para expandir).
- **SetRow:** `# | anterior | [− kg +] | [− reps +] | ✓`. O estado **atual** tem borda `--ac` 2 px e ✓ de 56 px. O estado **feito** usa fundo `--ac-soft`, números em `--ink`, ✓ preenchido e `aria-pressed="true"`. O estado **PR** ganha um selo dourado `--pr`. Swipe com faixa revelando "✓ Feito"/"Desfazer".
- **Stepper:** `role="group"`, botões de 48×48 com `aria-label="Diminuir carga"`, valor `inputmode="decimal"` `--t-num-l`, passo configurável, toque longo que acelera.
- **RestDock:** cartão `--ink` sobre o bg com anel de progresso ao redor do tempo (`--t-num-xl`), botões −15/+15/Pular de 48 px, e "Próximo: Supino · série 3 · 80 kg × 8" para que se saiba o que vem depois sem rolar. Fica acima da nav, e o body reserva espaço com a classe `resting`.
- **Sheet/Dialog:** `<dialog>` nativo, bottom-sheet no celular (com alça de arrastar pra fechar) e centralizado ≥ 720 px.
- **Toast/Undo:** `role=status`, abaixo da ActiveBar (`top: calc(var(--bar-h) + 8px)`), com ação "Desfazer".
- **Chip/Segmented:** chips com estado `aria-pressed`, rolagem horizontal com máscara de fade nas bordas.
- **Botões:** `primary` (laranja), `secondary` (`--s2`), `ghost`, `danger` (`--danger-soft` / texto `--danger`). Todos com min-height `--hit`.

### Mídia de execução do exercício

**Modelo de dados:** cada exercício pode ter `media:{a:'url-frame-inicio', b:'url-frame-fim', video:'https://…'}`. Os frames podem ser WebP/SVG pequenos (ideal ≤ 20 KB cada, mesmo enquadramento e fundo transparente ou escuro).

**1. No card do exercício (durante o treino): miniatura de 2 frames.**
- Quadrado de 72×72 à esquerda do nome, com `border-radius:12px`, fundo `--s2`.
- Os dois `<img>` empilhados alternam por **crossfade** a cada 900 ms: frame A (início) → B (fim) → A, com ritmo próximo de uma repetição real.

```css
.mov{position:relative;width:72px;aspect-ratio:1;border-radius:12px;overflow:hidden;background:var(--s2)}
.mov img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
.mov img+img{opacity:0}
@media (prefers-reduced-motion:no-preference){
  .mov.play img+img{animation:mov 1.8s steps(1,end) infinite}  /* troca seca = "flip" de 2 frames */
  /* alternativa mais suave: animation:movfade 1.8s ease-in-out infinite */
}
@keyframes mov{0%,49%{opacity:0}50%,100%{opacity:1}}
@keyframes movfade{0%,35%{opacity:0}50%,85%{opacity:1}100%{opacity:0}}
```

- A animação **só roda quando o card é o atual** (classe `.play` posta via IntersectionObserver + estado), para economizar bateria e não poluir a tela. Nos demais cards, fica parada no frame B.
- Com movimento reduzido, mostra o frame B estático, e um toque alterna manualmente A/B ("Início | Fim", segmented abaixo).
- Um toque na miniatura abre o modal na aba "Execução". `alt="Supino reto: posição inicial/final"`.
- Indicador sutil "A ↔ B" em `--t-label` no canto, para deixar claro que são duas posições.

**2. No modal (sheet) do exercício: abas "Execução | Vídeo | Notas".**
- **Execução:** frames A e B grandes (aspect-ratio 4/3) lado a lado em ≥ 560 px e alternando no celular, com legendas "1. Início" / "2. Fim" ligadas aos passos do "Como fazer" (passo 1 destaca o frame A, o último passo o frame B). Inclui um controle de velocidade (lento/normal) e pausa.
- **Vídeo:** player embutido **sob demanda** (clique para carregar, privacidade e dados móveis):
  - Se a URL salva for do YouTube (`youtu.be/ID`, `youtube.com/watch?v=ID`, `/shorts/ID`), mostrar uma fachada com thumbnail `https://i.ytimg.com/vi/ID/hqdefault.jpg` + botão ▶ 64 px. Ao tocar, troca por `<iframe src="https://www.youtube-nocookie.com/embed/ID?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy" title="Vídeo: Supino reto">`.
  - Se for `.mp4`/`.webm`, usar `<video controls playsinline muted preload="none" poster="frameB">` com loop opcional e botões 0,5×/1×.
  - Qualquer outra URL vira botão "Abrir vídeo ↗" (comportamento atual). Sem URL salva, mostra o botão de busca no YouTube atual + campo "Colar link do professor".
  - Validar com `new URL()` e protocolo `https:` (B20). Mostrar uma prévia do título/thumbnail antes de salvar.
- **Notas:** "Como fazer" e "Erros comuns" (os erros com ícone ⚠ em `--danger`), além de anotações pessoais por exercício (ajuste de banco, pino da máquina), muito pedidas em academia.
- No treino ativo, o vídeo fica no sheet, sem sair do app. Hoje o link `target=_blank` tira o usuário do treino.

### Layouts por breakpoint

- **≤ 560 px:** 1 coluna. RestDock acima da nav. ActiveBar de 1 linha. SetRow com steppers (o "Anterior" vira uma linha pequena abaixo do número da série, para caber).
- **720 px:** cards com mídia de 96 px e SetRow completa em 1 linha. A nav pode virar trilho lateral em paisagem.
- **≥ 1024 px:** 2 colunas na tela de treino (lista de exercícios à esquerda, exercício atual + mídia grande à direita). Modal centralizado com largura de 720 px.
