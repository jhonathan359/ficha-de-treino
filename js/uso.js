// Frequência de uso: "o que a pessoa mais usa abre na hora; quanto mais usa, menos aquilo mexe".
// Conta quantas vezes cada ação foi feita (localStorage 'ficha.uso', só números, nada pessoal)
// e diz quanto movimento cada ação merece: 'cheio' | 'curto' | 'nenhum'.
//
// Como usar (ver CLAUDE.md):
//   import {registrar,nivelMovimento} from './uso.js';
//   registrar('modal');                       // conte a ação quando ela acontece
//   if(nivelMovimento('modal')==='cheio') ... // antes de animar, pergunte o nível
// No CSS, o <html> carrega data-mov-<acao>="cheio|curto|nenhum" para cada ação de ACOES:
//   html[data-mov-modal=curto] #modal .bx{animation-duration:.12s}
//   html[data-mov-modal=nenhum] #modal .bx{animation:none}
const LS = 'ficha.uso';
// Ações conhecidas (viram atributos data-mov-* no <html>).
export const ACOES = ['aba', 'modal', 'trocar', 'menu', 'finalizar', 'comecar', 'serie', 'stepper'];
// Repetidas dezenas de vezes por treino: nunca animam.
const SEMPRE_NENHUM = new Set(['serie', 'stepper']);
// Até CHEIO usos: animação completa; até CURTO: animação curta; depois, nenhuma.
export const LIMITES = { cheio: 5, curto: 30 };

let C = null, t = 0;
function ler() {
  if (C) return C;
  try { C = JSON.parse(localStorage.getItem(LS) || '{}') } catch (e) { C = null }
  if (!C || typeof C !== 'object' || Array.isArray(C)) C = {};
  return C;
}
function gravar() { t = 0; try { localStorage.setItem(LS, JSON.stringify(ler())) } catch (e) { } }
const reduz = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const attr = a => 'mov' + a.split('-').map(p => p[0].toUpperCase() + p.slice(1)).join('');

export function usos(acao) { const n = +ler()[acao]; return n > 0 ? n : 0 }

// Nível de movimento da ação. `n` opcional (para testar sem mexer no contador).
export function nivelMovimento(acao, n = usos(acao)) {
  if (SEMPRE_NENHUM.has(acao) || reduz()) return 'nenhum';
  return n < LIMITES.cheio ? 'cheio' : n < LIMITES.curto ? 'curto' : 'nenhum';
}
// A ação já é "de casa": nada de animação nela.
export function usoFrequente(acao, n = usos(acao)) { return SEMPRE_NENHUM.has(acao) || n >= LIMITES.curto }

// Conta um uso. A gravação é agrupada (1 escrita por segundo no máximo) para não pesar no toque.
export function registrar(acao) {
  const c = ler(); c[acao] = usos(acao) + 1;
  // agrupa: no máximo 1 escrita por segundo, feita quando o navegador estiver ocioso
  if (!t) t = setTimeout(() => typeof requestIdleCallback === 'function' ? requestIdleCallback(gravar, { timeout: 2000 }) : gravar(), 1000);
  marcar(acao);
  return c[acao];
}
function marcar(acao) { if (ACOES.includes(acao) && typeof document !== 'undefined') document.documentElement.dataset[attr(acao)] = nivelMovimento(acao) }

// Aba aberta quando o app é aberto sem endereço (#): a mais usada, se ela ganhar com folga da tela de treino.
export function abaPreferida(abas, padrao = 'hoje') {
  let melhor = padrao, n = usos('aba-' + padrao) + 10;
  for (const a of abas) { const k = usos('aba-' + a); if (k >= n) { melhor = a; n = k } }
  return melhor;
}

export function ligarUso() {
  ACOES.forEach(marcar);
  try { matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => ACOES.forEach(marcar)) } catch (e) { }
  addEventListener('pagehide', () => { if (t) { clearTimeout(t); gravar() } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && t) { clearTimeout(t); gravar() } });
}
