// Boneco animado (veio do "Treino a dois"): desenho próprio em SVG, sem mídia de terceiros.
// Usado só nos exercícios que não têm ilustração Everkinetic nem foto (ver M em js/midia.js).
// Miniatura: pose inicial parada. Modal: anima entre a pose inicial (A) e a final (B).
const pz = s => { const k = 'HSEWPKAT', o = {}; s.trim().split(/\s+/).forEach((p, i) => { o[k[i]] = p.split(',').map(Number) }); return o };
// poses de início (A) e fim (B) de cada padrão de movimento; vista lateral, ou de frente (front) espelhada
const ANIM = {
  press: { A: pz('66,90 80,96 84,72 84,48 122,96 150,98 156,146 166,150'), B: { E: [72, 104], W: [90, 80] }, eq: 'bench' },
  testa: { A: pz('66,90 80,96 86,62 84,38 122,96 150,98 156,146 166,150'), B: { W: [64, 74] }, eq: 'bench' },
  cablerow: { A: pz('112,62 112,74 92,88 72,90 118,116 88,104 64,114 60,104'), B: { H: [114, 62], S: [114, 74], E: [132, 90], W: [110, 94] }, eq: 'rowseat', cable: [36, 92] },
  sitstand: { A: pz('124,34 124,46 146,48 168,48 124,88 128,118 126,148 136,150'), B: { H: [138, 66], S: [132, 78], E: [154, 80], W: [176, 80], P: [106, 110], K: [136, 118] }, eq: 'box' },
  calf: { A: pz('124,36 124,48 126,72 128,94 124,90 126,120 122,148 136,142'), B: { H: [124, 26], S: [124, 38], E: [126, 62], W: [128, 84], P: [124, 80], K: [126, 110], A: [128, 130] }, eq: 'step' },
  abductor: { A: pz('120,52 132,66 138,88 140,106 128,110 130,118 130,148 134,150'), B: { K: [150, 116], A: [156, 146], T: [160, 150] }, front: 1, eq: 'fseat' },
  deadbug: { A: pz('56,138 68,142 70,118 72,94 108,142 110,112 134,112 138,104'), B: { E: [50, 128], W: [30, 136], K: [132, 130], A: [160, 138], T: [164, 130] } }
};
const EQ = {
  bench: '<rect class="eq" x="52" y="100" width="92" height="7" rx="3"/><path class="eqs" d="M62 107V150M134 107V150"/>',
  rowseat: '<rect class="eq" x="100" y="118" width="38" height="8" rx="3"/><path class="eqs" d="M56 94V122M119 126V150"/><circle class="eq" cx="36" cy="92" r="5"/>',
  box: '<rect class="eq" x="84" y="112" width="26" height="38" rx="3"/>',
  step: '<rect class="eq" x="132" y="142" width="44" height="8" rx="2"/>',
  fseat: '<rect class="eq" x="92" y="112" width="56" height="8" rx="3"/><path class="eqs" d="M120 120V150"/>'
};
// exercício → [padrão, onde a carga fica presa, sem cabo]
const AN = {
  'supino-maq': ['press', { W: 'handle' }], 'triceps-testa': ['testa', { W: 'plate' }], 'remada-maq': ['cablerow', { W: 'handle' }, 1],
  'agach-banco': ['sitstand', {}], 'panturrilha-sent': ['calf', {}], 'abdutora': ['abductor', { K: 'pad' }], 'dead-bug': ['deadbug', {}]
};
const LOAD = { plate: '<circle class="ld" r="10"/>', handle: '<circle class="ld" r="4.5"/>', pad: '<circle class="eq" r="6" style="opacity:.9"/>' };
const SEGS = {
  side: [[['S'], ['P']], [['S'], ['E'], ['W']], [['P'], ['K'], ['A'], ['T']]],
  front: [[['cS'], ['cP']], [['S'], ['S', 1]], [['P'], ['P', 1]], [['S'], ['E'], ['W']], [['S', 1], ['E', 1], ['W', 1]], [['P'], ['K'], ['A'], ['T']], [['P', 1], ['K', 1], ['A', 1], ['T', 1]]]
};
const gp = (P, k, m) => k === 'cS' ? [120, P.S[1]] : k === 'cP' ? [120, P.P[1]] : m ? [240 - P[k][0], P[k][1]] : P[k];
const ptsOf = (P, sg) => sg.map(([j, m]) => gp(P, j, m).join(',')).join(' ');
const pose = (D, f) => { const B = Object.assign({}, D.A, D.B), P = {}; for (const j in D.A) { const a = D.A[j], b = B[j]; P[j] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] } return P };

export const temBoneco = id => !!AN[id];

// SVG do boneco na pose inicial. grande=true: com a pose final em sombra e pronto pra animar (ligarBonecos).
export function boneco(id, grande, rotulo) {
  const a = AN[id]; if (!a) return '';
  const [k, att, nc] = a, D = ANIM[k], segs = SEGS[D.front ? 'front' : 'side'], P = D.A, B = pose(D, 1);
  const loads = Object.entries(att).flatMap(([j, t]) => D.front ? [[j, t, 0], [j, t, 1]] : [[j, t, 0]]);
  return `<svg class="boneco" viewBox="0 0 240 160" ${grande ? `data-boneco="${id}" role="img" aria-label="${rotulo || 'Animação da execução'}"` : 'aria-hidden="true"'}><path class="eqs" d="M0 150H240" style="opacity:.35"/>${EQ[D.eq] || ''}`
    + (grande && !D.front ? segs.map(sg => `<polyline class="gh" points="${ptsOf(B, sg)}"/>`).join('') + `<circle cx="${B.H[0]}" cy="${B.H[1]}" r="9" class="ghc"/>` : '')
    + (D.cable && !nc ? `<line class="cb" x1="${D.cable[0]}" y1="${D.cable[1]}" x2="${P.W[0]}" y2="${P.W[1]}"/>` : '')
    + segs.map(sg => `<polyline class="fg" points="${ptsOf(P, sg)}"/>`).join('')
    + `<circle class="hd" r="9" cx="${P.H[0]}" cy="${P.H[1]}"/>`
    + loads.map(([j, t, m]) => { const q = gp(P, j, m); return `<g class="la" transform="translate(${q[0]} ${q[1]})">${LOAD[t]}</g>` }).join('') + '</svg>';
}

const ez = x => .5 - Math.cos(Math.PI * x) / 2;
// segura embaixo, sobe ~1 s, segura em cima, desce ~1,5 s
const fase = c => c < .12 ? 0 : c < .42 ? ez((c - .12) / .3) : c < .56 ? 1 : ez(1 - (c - .56) / .44);
const RMQ = matchMedia('(prefers-reduced-motion: reduce)');
const TOCA = new Set(); let raf = 0;
function desenhar(p, f) {
  const P = pose(p.D, f);
  p.segs.forEach((sg, i) => p.fg[i].setAttribute('points', ptsOf(P, sg)));
  p.hd.setAttribute('cx', P.H[0]); p.hd.setAttribute('cy', P.H[1]);
  if (p.cb) { p.cb.setAttribute('x2', P.W[0]); p.cb.setAttribute('y2', P.W[1]) }
  p.loads.forEach(([j, , m], i) => { const q = gp(P, j, m); p.la[i].setAttribute('transform', `translate(${q[0]} ${q[1]})`) });
}
function loop(now) {
  TOCA.forEach(p => {
    if (!p.svg.isConnected) { TOCA.delete(p); return }
    const parado = p.svg.closest('.pausado');
    if (parado) { if (!p.pausa) p.pausa = now; return }
    if (p.pausa) { p.t0 += now - p.pausa; p.pausa = 0 }
    desenhar(p, fase(((now - p.t0) % p.dur) / p.dur));
  });
  raf = TOCA.size ? requestAnimationFrame(loop) : 0;
}
// anima os bonecos grandes que estão na página (modal do exercício)
export function ligarBonecos(raiz = document) {
  if (RMQ.matches) return;// movimento reduzido: fica a pose inicial com a final em sombra
  raiz.querySelectorAll('svg[data-boneco]').forEach(svg => {
    if (svg.__b) return;
    const [k, att] = AN[svg.dataset.boneco], D = ANIM[k];
    const p = svg.__b = {
      svg, D, segs: SEGS[D.front ? 'front' : 'side'], fg: [...svg.querySelectorAll('.fg')], hd: svg.querySelector('.hd'), cb: svg.querySelector('.cb'),
      la: [...svg.querySelectorAll('.la')], loads: Object.entries(att).flatMap(([j, t]) => D.front ? [[j, t, 0], [j, t, 1]] : [[j, t, 0]]), dur: D.dur || 2800, t0: performance.now(), pausa: 0
    };
    TOCA.add(p);
  });
  if (TOCA.size && !raf) raf = requestAnimationFrame(loop);
}
