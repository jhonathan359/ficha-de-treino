# Créditos das mídias de execução

## Ilustrações: Everkinetic (CC BY-SA 4.0)

As ilustrações em `assets/exercicios/<id>/0.svg` (relaxado) e `1.svg` (contraído) vêm do projeto
**Everkinetic** — https://github.com/everkinetic/data — baseado em http://everkinetic.com, criado por
Greg Priday, com dados abertos mantidos por Greg Priday e Frank Paczynski.

- **Licença:** Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0) —
  https://creativecommons.org/licenses/by-sa/4.0/ (conferida no `LICENSE.md` e no `package.json` do repositório).
- **Versão usada:** commit `446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6`, arquivos `dist/svg/<id>-relaxation.svg` e `<id>-tension.svg`.
- **Alterações:** os arquivos foram só minificados com SVGO (precisão de 1 casa decimal), sem mudança visual
  intencional, e renomeados para `0.svg`/`1.svg`. Essas versões continuam sob **CC BY-SA 4.0**.
- **No app:** o crédito "Ilustrações: Everkinetic, CC BY-SA 4.0" aparece com link abaixo da animação, no modal do exercício.

| Arquivos | Everkinetic | Correspondência |
|---|---|---|
| `supino/0.svg`, `supino/1.svg` | 0042 `bench-press` | exato |
| `supino-incl-h/0.svg`, `supino-incl-h/1.svg` | 0061 `dumbbell-incline-bench-press` | exato |
| `crucifixo/0.svg`, `crucifixo/1.svg` | 0056 `dumbbell-flys` | exato |
| `crossover/0.svg`, `crossover/1.svg` | 0048 `cable-crossover` | exato |
| `flexao/0.svg`, `flexao/1.svg` | 0077 `push-ups` | exato |
| `remada-curvada/0.svg`, `remada-curvada/1.svg` | 0026 `reverse-grips-bent-over-barbell-rows` | aproximado: pegada supinada |
| `remada-baixa/0.svg`, `remada-baixa/1.svg` | 0025 `seated-cable-rows` | exato |
| `barra-fixa/0.svg`, `barra-fixa/1.svg` | 0087 `pull-ups` | exato |
| `terra/0.svg`, `terra/1.svg` | 0099 `barbell-dead-lifts` | exato |
| `desenvolvimento/0.svg`, `desenvolvimento/1.svg` | 0038 `one-arm-dumbbell-shoulder-press` | aproximado: unilateral (0012 sem SVG) |
| `elevacao-lat/0.svg`, `elevacao-lat/1.svg` | 0018 `lateral-dumbbell-raises` | exato |
| `rosca-direta/0.svg`, `rosca-direta/1.svg` | 0211 `biceps-curls-with-barbell` | exato |
| `rosca-alt/0.svg`, `rosca-alt/1.svg` | 0223 `alternating-biceps-curl-with-dumbbell` | exato |
| `rosca-martelo/0.svg`, `rosca-martelo/1.svg` | 0227 `biceps-hammer-curl-with-dumbbell` | exato |
| `triceps-polia/0.svg`, `triceps-polia/1.svg` | 0206 `triceps-pushdown-with-rope-and-cable` | exato |
| `triceps-frances/0.svg`, `triceps-frances/1.svg` | 0194 `seated-triceps-press-with-dumbbell` | exato |
| `mergulho/0.svg`, `mergulho/1.svg` | 0172 `tricep-dips-using-body-weight` | exato |
| `agachamento/0.svg`, `agachamento/1.svg` | 0122 `barbell-squat` | exato |
| `leg-press/0.svg`, `leg-press/1.svg` | 0127 `leg-press` | exato |
| `extensora/0.svg`, `extensora/1.svg` | 0142 `leg-extensions` | exato |
| `flexora/0.svg`, `flexora/1.svg` | 0117 `lying-leg-curl-machine` | exato |
| `stiff/0.svg`, `stiff/1.svg` | 0118 `romanian-dead-lift` | aproximado: romanian deadlift |
| `afundo/0.svg`, `afundo/1.svg` | 0115 `dumbbell-lunges` | exato |
| `panturrilha/0.svg`, `panturrilha/1.svg` | 0282 `standing-calf-raises-using-machine` | exato |
| `prancha/0.svg`, `prancha/1.svg` | 0113 `side-plank` | aproximado: prancha lateral |
| `abd-infra/0.svg`, `abd-infra/1.svg` | 0021 `flat-bench-leg-raises` | exato |

Sem ilustração do Everkinetic: `puxada`, `remada-unil`, `face-pull` e `hip-thrust` (usam as fotos abaixo).

## Fotos: free-exercise-db (não ficam neste repositório)

Como alternativa e fallback, o app mostra fotos do **free-exercise-db** — https://github.com/yuhonas/free-exercise-db —
carregadas direto de `raw.githubusercontent.com`, fixadas no commit `1970b4a8326c2e2f65d289aca7f9b7420fddf48e`
(`exercises/<id>/0.jpg` início e `1.jpg` fim; mapeamento em `docs/mapa-midia.json`).

- Os **dados** do free-exercise-db são de domínio público (Unlicense), mas o próprio projeto avisa que as **imagens não têm
  licença garantida**. Por isso elas **não são copiadas** para cá: o app é de uso pessoal e só as exibe por link.
- No app, o crédito "Fotos: free-exercise-db" aparece quando a foto está na tela. Sem internet, a foto cai no estado sem mídia.
