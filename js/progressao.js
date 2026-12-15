// Progressão automática (veio do "Treino a dois"), no formato de sessão do app.
// Dupla ('std'): mesma carga até todas as séries baterem o topo da faixa; aí sobe o incremento e volta pro piso.
// Iniciante ('base'): reps até o topo, depois +1 série até o máximo (sm), só então carga.
// Recalibrar: duas sessões seguidas abaixo do mínimo tiram 10% da carga.
// Item da ficha: {ex, sets, reps:'8-12', rest, kg?, inc?, sm?, t?:'bw'|'time', sled?}
// Histórico: treinos finalizados, do mais novo pro mais antigo; cada um com items[{ex, sets:[{w,r}]}] (só séries feitas).
export const TAG = { start: ['Começo', ''], reps: ['+1 rep', ''], sets: ['+1 série', 'up'], up: ['Sobe carga', 'up'], down: ['Recalibrar', 'dn'], hold: ['Segura', ''] };
const NF = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const fmt = n => NF.format(Math.round(n * 100) / 100);
export const faixa = r => { const p = String(r ?? '').split('-').map(v => parseFloat(String(v).replace(',', '.'))); const lo = Math.max(1, Math.round(p[0]) || 8); return [lo, Math.max(lo, Math.round(p[1]) || lo)] };
const INC = { 'Barra': 2.5, 'Máquina': 5, 'Polia': 2.5, 'Halteres': 2, 'Peso corporal': 0 };
// tipo de carga: kg, peso do corpo ou tempo (segundos ficam no campo de reps)
export const tipo = (item, x) => item.t || (x && x.t) || (x && x.eq === 'Peso corporal' ? 'bw' : 'kg');
export const incDe = (item, x) => item.inc != null && item.inc !== '' ? +item.inc : tipo(item, x) === 'time' ? 5 : (INC[x && x.eq] ?? 2.5);
const arred = (v, inc) => inc ? Math.max(0, Math.round(v / inc) * inc) : v;

// últimas `n` vezes que o exercício foi feito (séries feitas), do mais novo pro mais antigo
export function ultimas(S, ex, n = 2, pular) {
  const out = [];
  for (const s of S) { if (pular && s.id === pular) continue; const i = s.items && s.items.find(i => i.ex === ex); if (i && i.sets && i.sets.length) { out.push(i.sets); if (out.length >= n) break } }
  return out;
}

// → {kg, sets, reps, tag, note}
export function sugerir(item, x, S, modo = 'std') {
  const [lo, hi] = faixa(item.reps), T = tipo(item, x), inc = incDe(item, x), un = T === 'time' ? 's' : ' reps';
  const sets0 = Math.max(1, +item.sets || 3), kg0 = T === 'kg' ? +item.kg || 0 : 0;
  const h = ultimas(S, item.ex, 2);
  if (!h.length) return {
    kg: kg0, sets: sets0, reps: lo, tag: 'start',
    note: item.sled ? 'Primeira vez: máquina vazia, só o carrinho. Foco em descer controlando e subir sem travar o joelho.'
      : kg0 ? `Primeira vez: comece com ${fmt(kg0)} kg e ajuste até as últimas reps ficarem difíceis, sem perder a técnica.`
        : T === 'kg' ? 'Primeira vez: escolha uma carga em que sobrem 2 reps no tanque.' : `Primeira vez: faça ${lo}${un} com técnica limpa.`
  };
  // séries de referência: as da ficha, ou mais se já cresceram (iniciante); pular série num dia corrido não diminui a próxima
  const last = h[0], n = Math.max(last.length, sets0), kg = T === 'kg' ? Math.max(...last.map(s => +s.w || 0)) : 0, reps = last.map(s => +s.r || 0);
  const top = last.length >= sets0 && reps.every(r => r >= hi), min = reps.every(r => r >= lo);// só conta o topo com todas as séries feitas
  if (top) {
    if (modo === 'base' && n < (+item.sm || sets0)) return { kg, sets: n + 1, reps: lo, tag: 'sets', note: `Fechou ${hi}${un} em todas. Antes de pôr peso, ganha mais uma série.` };
    if (T === 'time') return { kg: 0, sets: n, reps: Math.min(hi + 15, Math.max(...reps) + 5), tag: 'up', note: 'Teto batido: +5 segundos por série.' };
    if (T === 'bw' || !inc) return { kg, sets: n, reps: hi, tag: 'up', note: 'Teto batido. Faz mais devagar (3 s na descida) ou passa pra uma variação mais difícil.' };
    return { kg: kg + inc, sets: n, reps: lo, tag: 'up', note: `Bateu ${hi}${un} em todas: sobe ${fmt(inc)} kg (${fmt(kg + inc)} kg) e volta pra ${lo}.` };
  }
  if (min) return { kg, sets: n, reps: Math.min(hi, Math.min(...reps) + (T === 'time' ? 5 : 1)), tag: 'reps', note: `Mesma carga${kg ? ` (${fmt(kg)} kg)` : ''}. Meta: ${T === 'time' ? '+5 s' : '+1 rep'} na série mais fraca.` };
  const antes = h[1] && h[1].some(s => (+s.r || 0) < lo);
  if (antes && kg > 0) { const k = arred(kg * .9, inc || 1); return { kg: k, sets: n, reps: lo, tag: 'down', note: `Duas sessões abaixo do mínimo: tira 10% (${fmt(k)} kg) e reconstrói a partir daí.` } }
  return { kg, sets: n, reps: lo, tag: 'hold', note: `Ficou abaixo de ${lo}${un}. Segura${kg ? ` ${fmt(kg)} kg` : ' a carga'} e tenta fechar o mínimo.` };
}

// Item da ficha pra quem é iniciante: menos séries, carga reduzida, faixa mais alta (do "Treino a dois").
export function paraIniciante(item, x) {
  const c = Object.assign({}, item), inc = incDe(item, x) || 1, [lo, hi] = faixa(item.reps);
  c.sets = 2; c.sm = 3; c.kg = item.kg ? Math.max(0, Math.round(item.kg * .3 / inc) * inc) : 0; c.reps = Math.max(10, lo) + '-' + Math.max(15, hi);
  return c;
}
export function paraDupla(item) { const c = Object.assign({}, item); delete c.sm; delete c.sled; c.sets = Math.max(3, +c.sets || 3); return c }
