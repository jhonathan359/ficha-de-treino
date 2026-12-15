// O casal: perfis, onde os dados moram e sincronização.
// Três modos, escolhidos sozinhos: Supabase (config.js preenchido) › banco do artifact do claude.ai › só o aparelho.
//
// No aparelho (localStorage):
//   ficha.perfil        quem está logado
//   ficha.dono          perfil dono dos dados antigos: usa as chaves de sempre (ficha.v1 / ficha.ativo), nada é convertido
//   ficha.v1[.<id>]     {R:{plans,week,videos,custom}, S, tp}  (plans/S de cada perfil; tp = quando o plano mudou)
//   ficha.ativo[.<id>]  treino em andamento de cada perfil
//   ficha.par           o que é dos dois: {week, modo:'semana'|'rotacao', videos, custom, lib, t}
// Na nuvem (Supabase: tabelas cfg/logs, supabase/schema.sql; artifact: coleções cfg/logs):
//   cfg  'par' → ficha.par · 'plan_<id>' → {plans, t}
//   logs '<id do treino>' (profile=<id>) → treino finalizado {…, t} ou {id, del:true, t}
//        'ativo_<id>' (profile=<id>) → {a: treino em andamento ou null, t}
const CF0 = {
  users: [{ id: 'ele', nome: 'Ele', pin: '1234', email: '', mode: 'std' }, { id: 'ela', nome: 'Ela', pin: '4321', email: '', mode: 'base' }],
  supabase: { url: '', anonKey: '' }, chatEndpoint: '/api/chat'
};
export const CF = Object.assign({}, CF0, window.TREINO_CONFIG || {});
if (!Array.isArray(CF.users) || !CF.users.length) CF.users = CF0.users;
export const USERS = {}, UIDS = [];
CF.users.forEach(u => { if (u && u.id && !USERS[u.id]) { USERS[u.id] = u; UIDS.push(u.id) } });
export const mate = p => UIDS.find(x => x !== p) || null;
export const nome = p => (USERS[p] || {}).nome || p || '';
export const modoDe = p => (USERS[p] || {}).mode === 'base' ? 'base' : 'std';
export const temSupabase = () => !!(CF.supabase && CF.supabase.url && CF.supabase.anonKey);

const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
export const K = {
  perfil: 'ficha.perfil', dono: 'ficha.dono', par: 'ficha.par',
  dados: p => p && p === lsGet('ficha.dono') ? 'ficha.v1' : 'ficha.v1.' + p,
  ativo: p => p && p === lsGet('ficha.dono') ? 'ficha.ativo' : 'ficha.ativo.' + p,
  // quando o treino em andamento mudou pela última vez (inclusive pra "nenhum"): sem isso, um treino já
  // finalizado volta da nuvem como "em andamento"
  ativoT: p => 'ficha.ativoT.' + p,
  chat: p => 'ficha.chat.' + p,
  fila: 'ficha.fila'// gravações que ainda não chegaram na nuvem (sobrevivem a fechar o app)
};

/* ---------- estado ---------- */
// P.d[id] = {plans, S, A, tp} de cada perfil. O do perfil logado é do app.js (R/S/active): par.js lê pelo `eu`.
export const P = { me: null, modo: 'local', par: null, d: {}, sb: null, db: null, eu: null, cb: null, pronto: false };

export function perfilSalvo() { const p = lsGet(K.perfil); return USERS[p] ? p : null }
// Primeiro login do aparelho: os dados que já estavam aqui (ficha.v1) ficam com quem entrou.
export function definirPerfil(p) {
  if (!USERS[p]) return false;
  if (!USERS[lsGet(K.dono)]) lsSet(K.dono, p);
  lsSet(K.perfil, p); P.me = p; return true;
}
export function esquecerPerfil() { lsSet(K.perfil, null) }

// Lê do aparelho o que é dos dois e o que é do outro perfil.
export function carregarLocal(me, R) {
  P.me = me;
  let par = lsGet(K.par);
  if (!par || !Array.isArray(par.week)) {
    // primeira vez: a semana, os vídeos e os exercícios próprios vêm dos dados antigos do aparelho (do dono), não de um perfil novo
    const v = lsGet('ficha.v1'), o = v && v.R ? v.R : R;
    par = { week: Array.isArray(o.week) && o.week.length === 7 ? o.week : R.week, modo: 'semana', videos: o.videos || {}, custom: o.custom || [], lib: {}, t: 0 };
  }
  par.videos = par.videos || {}; par.custom = par.custom || []; par.lib = par.lib || {}; par.modo = par.modo === 'rotacao' ? 'rotacao' : 'semana';
  P.par = par; lsSet(K.par, par);
  UIDS.filter(u => u !== me).forEach(u => {
    const v = lsGet(K.dados(u)) || {};
    P.d[u] = { plans: (v.R && v.R.plans) || null, S: Array.isArray(v.S) ? v.S : [], A: lsGet(K.ativo(u)), tp: v.tp || 0 };
  });
  (lsGet(K.fila) || []).forEach(x => { if (x && x.k) fila.salva[x.k] = x });
  return par;
}
// grava os dados do outro perfil sem apagar o que já estava lá (semana, vídeos e exercícios próprios dos dados antigos)
const guardarOutro = u => {
  const d = P.d[u]; if (!d) return;
  const v = lsGet(K.dados(u)) || {}; v.R = Object.assign({}, v.R, d.plans ? { plans: d.plans } : {}); v.S = d.S; v.tp = d.tp;
  lsSet(K.dados(u), v); lsSet(K.ativo(u), d.A);
};
// dados vieram da nuvem: não são mais a ficha padrão provisória
const planosReais = (u, plans, t) => { const d = P.d[u]; d.plans = plans; d.tp = t; delete d.padrao; guardarOutro(u) };

/* ---------- escrita na nuvem: fila por documento (a última versão ganha) ---------- */
const fila = { pend: {}, ocup: {}, tm: {}, salva: {} };
const guardarFila = () => lsSet(K.fila, Object.values(fila.salva));
let avisar = () => { };
export function aoSync(f) { avisar = f }
async function gravarNuvem(tipo, id, dados, perfil) {
  if (P.modo === 'claude') await P.db.collection(tipo).doc(id).set(tipo === 'logs' ? Object.assign({}, dados, { p: perfil }) : dados);
  else if (P.modo === 'supabase') {
    const linha = tipo === 'logs' ? { id, profile: perfil, data: dados, updated_at: new Date().toISOString() } : { id, data: dados, updated_at: new Date().toISOString() };
    const { error } = await P.sb.from(tipo).upsert(linha); if (error) throw error;
  }
}
async function esvaziar(k) {
  if (fila.ocup[k]) return; fila.ocup[k] = 1;
  while (fila.pend[k]) {
    const [tipo, id, dados, perfil] = fila.pend[k]; delete fila.pend[k];
    try { await gravarNuvem(tipo, id, dados, perfil); if (fila.salva[k] && fila.salva[k].dados === dados && !fila.pend[k]) { delete fila.salva[k]; guardarFila() } avisar('ok') }
    catch (e) { avisar('erro') }// fica em ficha.fila e vai de novo na próxima conexão
  }
  fila.ocup[k] = 0;
}
function enfileirar(tipo, id, dados, perfil, espera = 0) {
  const k = tipo + '/' + id;
  // sem nuvem ainda (offline, ou antes de conectar): guarda o que é importante pra mandar depois
  if (P.modo === 'local') { if (temSupabase() || (window.claude && window.claude.use)) { fila.salva[k] = { k, tipo, id, dados: clone(dados), perfil }; guardarFila() } return }
  clearTimeout(fila.tm[k]);
  const vai = () => { fila.tm[k] = 0; const c = clone(dados); fila.pend[k] = [tipo, id, c, perfil]; fila.salva[k] = { k, tipo, id, dados: c, perfil }; guardarFila(); esvaziar(k) };
  espera ? fila.tm[k] = setTimeout(vai, espera) : vai(); avisar('salvando');
}
// manda de novo o que ficou na fila (offline ou app fechado antes de gravar)
const reenviar = () => Object.values(fila.salva).forEach(x => { if (!fila.pend[x.k] && !fila.tm[x.k]) { fila.pend[x.k] = [x.tipo, x.id, x.dados, x.perfil]; esvaziar(x.k) } });
export const pendente = () => Object.keys(fila.pend).length > 0 || Object.keys(fila.tm).some(k => fila.tm[k]);

/* ---------- salvar ---------- */
export function salvarPar() { P.par.t = Date.now(); lsSet(K.par, P.par); enfileirar('cfg', 'par', P.par) }
export function salvarPlanos(u, plans) {
  let t = Date.now();
  if (u !== P.me) {
    const d = P.d[u] = P.d[u] || { S: [], A: null };
    // ficha padrão provisória (as de verdade ainda não chegaram da nuvem): grava com tempo baixo, pra nunca passar por cima delas
    if (d.padrao) t = (d.tp || 0) + 1;
    d.plans = plans; d.tp = t; guardarOutro(u);
  }
  enfileirar('cfg', 'plan_' + u, { plans, t }, null, 400);
  return t;
}
export function salvarSessao(u, s) { s.t = Date.now(); enfileirar('logs', s.id, s, u) }
export function apagarSessao(u, id) { enfileirar('logs', id, { id, del: true, t: Date.now() }, u) }
// treino em andamento: o outro acompanha (chip e "Juntos"); agrupado para não gravar a cada toque
export function salvarAtivo(u, a) { const t = Date.now(); if (u === P.me) lsSet(K.ativoT(u), t); enfileirar('logs', 'ativo_' + u, { a: a || null, t }, u, a ? 1500 : 0) }
const ativoT = () => Math.max(lsGet(K.ativoT(P.me)) || 0, (P.eu().A && P.eu().A.tm) || 0);

/* ---------- leitura da nuvem ---------- */
const okSessao = v => v && !v.del && typeof v.date === 'string' && Array.isArray(v.items);
// junta o que veio da nuvem com o que está no aparelho: o mais novo ganha; o que só existe aqui sobe
function aplicar(cfg, logs) {
  const eu = P.eu(), mudou = new Set();
  // o que é dos dois
  const np = cfg.par;
  if (np && (np.t || 0) >= (P.par.t || 0) && !(np.t === P.par.t && np.t)) {
    // a da nuvem ganha; se o aparelho nunca editou (t=0), junta antes o que só existe aqui (dados da versão antiga)
    const loc = P.par, nov = Object.assign({ videos: {}, custom: [], lib: {}, modo: 'semana' }, clone(np));
    const somou = !(loc.t || 0) && juntarPar(nov, loc);
    P.par = nov; if (somou) { P.par.t = Math.max(Date.now(), (np.t || 0) + 1); enfileirar('cfg', 'par', P.par) }
    lsSet(K.par, P.par); mudou.add('par');
  }
  else if (!np || (P.par.t || 0) > (np.t || 0)) enfileirar('cfg', 'par', P.par);
  // planos
  UIDS.forEach(u => {
    const c = cfg['plan_' + u], local = u === P.me ? { plans: eu.R.plans, tp: eu.tp } : P.d[u] || {};
    if (c && c.plans && (c.t || 0) > (local.tp || 0)) {
      if (u === P.me) P.cb.planos(clone(c.plans), c.t); else planosReais(u, clone(c.plans), c.t);
      mudou.add('planos:' + u);
    } else if (local.plans && (!c || (local.tp || 0) > (c.t || 0))) enfileirar('cfg', 'plan_' + u, { plans: local.plans, t: local.tp || 1 });// nunca editado: tempo baixo
  });
  // treinos
  UIDS.forEach(u => {
    const rem = logs[u] || { S: {}, del: new Set(), A: undefined };
    // apagado aqui sem ter chegado na nuvem: continua apagado
    Object.values(fila.salva).forEach(x => { if (x.tipo === 'logs' && x.perfil === u && x.dados && x.dados.del) { rem.del.add(x.id); delete rem.S[x.id] } });
    const S0 = u === P.me ? eu.S : (P.d[u] || {}).S || [];
    const porId = new Map(Object.entries(rem.S));
    let novo = false;
    S0.forEach(s => {
      if (rem.del.has(s.id)) { novo = true; return }// apagado em outro aparelho
      const r = porId.get(s.id);
      if (!r) { enfileirar('logs', s.id, s, u); porId.set(s.id, s) }// feito offline: sobe
      else if ((s.t || 0) > (r.t || 0)) { enfileirar('logs', s.id, s, u); porId.set(s.id, s) }
    });
    const S1 = [...porId.values()].filter(s => !rem.del.has(s.id)).sort((a, b) => b.start - a.start);
    if (S1.length !== S0.length || S1.some((s, i) => s !== S0[i] && (s.id !== S0[i].id || (s.t || 0) !== (S0[i].t || 0)))) novo = true;
    if (novo) { if (u === P.me) P.cb.sessoes(S1); else { P.d[u].S = S1; guardarOutro(u) } mudou.add('sessoes:' + u) }
    if (rem.A !== undefined) {
      const loc = u === P.me ? eu.A : (P.d[u] || {}).A;
      const lt = u === P.me ? ativoT() : loc ? loc.tm || 0 : 0;
      if (u !== P.me) { if (JSON.stringify(rem.A.a) !== JSON.stringify(loc)) { P.d[u].A = rem.A.a; guardarOutro(u); mudou.add('ativo:' + u) } }
      else if (rem.A.t > lt && JSON.stringify(rem.A.a) !== JSON.stringify(loc) && !(loc && rem.A.a && loc.id === rem.A.a.id && lt >= rem.A.t)) {
        lsSet(K.ativoT(P.me), rem.A.t); P.cb.ativo(rem.A.a); mudou.add('ativo:' + u);
      } else if (lt > rem.A.t && JSON.stringify(rem.A.a) !== JSON.stringify(loc)) enfileirar('logs', 'ativo_' + u, { a: loc || null, t: lt }, u);
    } else if (u === P.me && eu.A) enfileirar('logs', 'ativo_' + u, { a: eu.A, t: ativoT() || Date.now() }, u);
  });
  return mudou;
}
// junta em `a` os vídeos, exercícios próprios e vídeos enviados que só existem em `b`; true se acrescentou algo
function juntarPar(a, b) {
  let n = false; a.videos = a.videos || {}; a.custom = a.custom || []; a.lib = a.lib || {};
  for (const k in b.videos || {}) if (!a.videos[k]) { a.videos[k] = b.videos[k]; n = true }
  for (const x of b.custom || []) if (!a.custom.some(y => y.id === x.id)) { a.custom.push(x); n = true }
  for (const k in b.lib || {}) if (!a.lib[k]) { a.lib[k] = b.lib[k]; n = true }
  return n;
}
const vazioLogs = () => { const o = {}; UIDS.forEach(u => o[u] = { S: {}, del: new Set(), A: undefined }); return o };
function lerLinha(logs, id, perfil, v) {
  const L = logs[perfil]; if (!L || !v) return;
  if (id === 'ativo_' + perfil) { L.A = { a: v.a || null, t: v.t || 0 }; return }
  if (v.del) { L.del.add(id); return }
  if (okSessao(v)) L.S[id] = v;
}
// mudança que chega sozinha (tempo real): um documento por vez
function chegou(tipo, id, perfil, v) {
  if (!v) return;
  const cfg = {}, logs = vazioLogs();
  if (tipo === 'cfg') { cfg[id] = v; const m = new Set(); if (id === 'par') { if ((v.t || 0) > (P.par.t || 0)) { const nov = Object.assign({ videos: {}, custom: [], lib: {}, modo: 'semana' }, clone(v)); if (!(P.par.t || 0) && juntarPar(nov, P.par)) { nov.t = Date.now(); enfileirar('cfg', 'par', nov) } P.par = nov; lsSet(K.par, P.par); m.add('par') } }
    else if (id.startsWith('plan_')) { const u = id.slice(5); if (USERS[u] && v.plans) { const lt = u === P.me ? P.eu().tp : (P.d[u] || {}).tp; if ((v.t || 0) > (lt || 0)) { if (u === P.me) P.cb.planos(clone(v.plans), v.t); else planosReais(u, clone(v.plans), v.t); m.add('planos:' + u) } } }
    if (m.size) P.cb.mudou(m); return }
  if (!USERS[perfil]) return;
  if (id === 'ativo_' + perfil) {
    const a = v.a || null;
    if (perfil === P.me) { const loc = P.eu().A; if ((v.t || 0) > ativoT() && JSON.stringify(a) !== JSON.stringify(loc)) { lsSet(K.ativoT(P.me), v.t || 0); P.cb.ativo(a); P.cb.mudou(new Set(['ativo:' + perfil])) } return }
    P.d[perfil].A = a; guardarOutro(perfil); P.cb.mudou(new Set(['ativo:' + perfil])); return;
  }
  const S0 = perfil === P.me ? P.eu().S : P.d[perfil].S;
  let S1;
  if (v.del) S1 = S0.filter(s => s.id !== id);
  else if (okSessao(v)) { const i = S0.findIndex(s => s.id === id); if (i >= 0 && (S0[i].t || 0) >= (v.t || 0)) return; S1 = i >= 0 ? S0.map((s, k) => k === i ? v : s) : [v].concat(S0).sort((a, b) => b.start - a.start) }
  else return;
  if (S1.length === S0.length && S1.every((s, i) => s === S0[i])) return;
  if (perfil === P.me) P.cb.sessoes(S1); else { P.d[perfil].S = S1; guardarOutro(perfil) }
  P.cb.mudou(new Set(['sessoes:' + perfil]));
}

/* ---------- conectar ---------- */
// cb: {eu:()=>({R,S,A,tp}), planos(p,t), sessoes(S), ativo(A), mudou(Set), precisaLogin()}
export async function conectar(cb) {
  P.cb = cb; P.eu = cb.eu;
  if (temSupabase()) return conectarSupabase();
  return conectarArtifact();
}
async function carregarScript(src) {
  await new Promise(r => { const s = document.createElement('script'); s.src = src; s.onload = r; s.onerror = r; document.head.appendChild(s) });
}
export async function clienteSupabase() {
  if (P.sb) return P.sb;
  if (!window.supabase) await carregarScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js');
  if (!window.supabase || !window.supabase.createClient) return null;
  P.sb = window.supabase.createClient(CF.supabase.url, CF.supabase.anonKey);
  return P.sb;
}
// e-mail da sessão do Supabase → perfil do config.js
export async function perfilDaSessao() {
  const sb = await clienteSupabase(); if (!sb) return null;
  try { const { data } = await sb.auth.getSession(); const em = data && data.session && data.session.user && data.session.user.email; return perfilPorEmail(em) } catch (e) { return null }
}
export const perfilPorEmail = em => { if (!em) return null; const u = CF.users.find(x => x.email && x.email.toLowerCase() === String(em).toLowerCase()); return u ? u.id : null };
export async function entrarSupabase(email, senha) {
  const sb = await clienteSupabase(); if (!sb) return { erro: 'Sem conexão com o Supabase.' };
  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: 'E-mail ou senha não batem.' };
  const u = perfilPorEmail((data.user && data.user.email) || email);
  if (!u) { try { await sb.auth.signOut() } catch (e) { } return { erro: 'Esse e-mail não está no config.js.' } }
  return { perfil: u };
}
export async function sair() { if (P.sb) try { await P.sb.auth.signOut() } catch (e) { } esquecerPerfil() }
export async function tokenSupabase() { try { const { data } = await P.sb.auth.getSession(); return data.session ? data.session.access_token : '' } catch (e) { return '' } }

async function conectarSupabase() {
  avisar('conectando');
  const sb = await clienteSupabase();
  if (!sb) { avisar('offline'); return }
  if ((await perfilDaSessao()) !== P.me) { P.cb.precisaLogin(); return }
  P.modo = 'supabase';
  // o Supabase devolve no máximo 1000 linhas por pedido: lê em páginas
  const tudo = async (t, cols) => { const out = []; for (let i = 0; ; i += 1000) { const r = await sb.from(t).select(cols).range(i, i + 999); if (r.error) return r; out.push(...(r.data || [])); if (!r.data || r.data.length < 1000) return { data: out } } };
  const [a, b] = await Promise.all([tudo('logs', 'id,profile,data'), tudo('cfg', 'id,data')]);
  if (a.error || b.error) { avisar('erro'); return }
  const cfg = {}, logs = vazioLogs();
  (b.data || []).forEach(r => cfg[r.id] = r.data);
  (a.data || []).forEach(r => lerLinha(logs, r.id, r.profile, r.data));
  P.pronto = true;
  const m = aplicar(cfg, logs); reenviar(); avisar('ok'); if (m.size) P.cb.mudou(m);
  sb.channel('ficha')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'logs' }, p => { const r = p.new; if (r && r.id) chegou('logs', r.id, r.profile, r.data) })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cfg' }, p => { const r = p.new; if (r && r.id) chegou('cfg', r.id, null, r.data) })
    .subscribe();
}
async function conectarArtifact() {
  try {
    const c = window.claude; if (!c || !c.use) return;
    const db = await c.use('db'); if (!db) return;
    avisar('conectando');
    const tempo = p => Promise.race([p, new Promise((_, j) => setTimeout(() => j(new Error('tempo esgotado')), 10000))]);
    const [sc, sl] = await tempo(Promise.all([db.collection('cfg').get(), db.collection('logs').get()]));
    P.db = db; P.modo = 'claude';
    const cfg = {}, logs = vazioLogs();
    sc.docs.forEach(d => cfg[d.id] = d.data());
    sl.docs.forEach(d => { const v = d.data(); lerLinha(logs, d.id, v && v.p || (d.id.startsWith('ativo_') ? d.id.slice(6) : null), v) });
    // versão de uma pessoa só: os dados ficavam em data/users/<conta>; na primeira vez, viram do perfil logado
    // cada perfil traz uma vez os dados da versão antiga (data/users/<conta>), mesmo que o outro já tenha migrado
    if (!cfg['migrado_' + P.me]) { await migrarArtifactAntigo(c, db); cfg['migrado_' + P.me] = { t: Date.now() }; try { await db.collection('cfg').doc('migrado_' + P.me).set({ t: Date.now() }) } catch (e) { } }
    P.pronto = true;
    const m = aplicar(cfg, logs); reenviar(); avisar('ok'); if (m.size) P.cb.mudou(m);
    try {
      db.collection('logs').onSnapshot(s => s.docChanges ? s.docChanges().forEach(ch => { const v = ch.doc.data(); chegou('logs', ch.doc.id, v && v.p || (ch.doc.id.startsWith('ativo_') ? ch.doc.id.slice(6) : null), v) }) : null, () => { });
      db.collection('cfg').onSnapshot(s => s.docChanges ? s.docChanges().forEach(ch => chegou('cfg', ch.doc.id, null, ch.doc.data())) : null, () => { });
    } catch (e) { }
  } catch (e) { P.modo = 'local'; avisar('local') }
}
async function migrarArtifactAntigo(c, db) {
  try {
    const u = await c.use('user'); const uid = u && await u.id(); if (!uid) return;
    const snap = await db.collection('data/users/' + uid).get();
    const eu = P.eu(), ids = new Set(eu.S.map(s => s.id)), novas = [];
    let r = null;
    snap.docs.forEach(x => { const v = x.data(); if (x.id === 'routine') r = v; else if (okSessao(v) && !ids.has(v.id)) novas.push(JSON.parse(JSON.stringify(v))) });
    if (novas.length) P.cb.sessoes(eu.S.concat(novas).sort((a, b) => b.start - a.start));
    if (r && r.plans && !eu.tp) P.cb.planos(r.plans, 1);
    // semana, vídeos e exercícios próprios eram da conta: viram dos dois (sem apagar o que já existe)
    if (r) {
      const antes = JSON.stringify(P.par), w = Array.isArray(r.week) && r.week.length === 7 ? r.week : null;
      juntarPar(P.par, { videos: r.videos, custom: r.custom });
      if (w && !(P.par.t || 0)) w.forEach((x, i) => P.par.week[i] = x);
      if (JSON.stringify(P.par) !== antes) { P.par.t = Date.now(); lsSet(K.par, P.par); enfileirar('cfg', 'par', P.par); P.cb.mudou(new Set(['par'])) }
    }
  } catch (e) { }
}
