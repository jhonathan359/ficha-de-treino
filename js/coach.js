// Coach por chat (veio do "Treino a dois").
// Vercel + Supabase: POST em CF.chatEndpoint (api/chat.js) com o token do login.
// Artifact do claude.ai: window.claude.use('sample'). Sem nenhum dos dois: explica o que falta.
import { CF, P, K, temSupabase, tokenSupabase } from './par.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') } catch (e) { return null } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };

// markdown mínimo: **negrito** e listas; tudo passa por esc() antes
const md = t => {
  const L = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n'); let h = '', ul = false;
  L.forEach(l => { const m = l.match(/^\s*[-•*]\s+(.*)/); if (m) { if (!ul) { h += '<ul>'; ul = true } h += `<li>${m[1]}</li>` } else { if (ul) { h += '</ul>'; ul = false } if (l.trim()) h += `<p>${l}</p>` } });
  return h + (ul ? '</ul>' : '');
};
const SUG = ['Que exercício dá pra fazer no lugar do agachamento livre?', 'Como eu sei se a carga está certa?', 'Sinto o ombro no supino. O que ajusto?', 'Monta um aquecimento de 5 minutos pra hoje'];

const C = { ctx: null, chat: [], ocupado: false, sample: null, de: null };
const chave = () => K.chat(P.me);
export function ligarCoach(ctx) { C.ctx = ctx }

export function vCoach() {
  // lê do aparelho uma vez por perfil: redesenhar a tela no meio de uma resposta não pode perder a pergunta
  if (C.de !== P.me) { C.chat = lsGet(chave()) || []; C.de = P.me }
  return `<div class="card co-cab"><h2>Coach</h2><p class="mu sm-t">Pergunta sobre o treino, troca de exercício, dor, carga. Ele conhece as fichas dos dois e os seus últimos treinos.</p></div>
  <div id="chat" class="chat" aria-live="polite">${msgs()}</div>
  <form class="co-form acao-fixa" data-a-form="coach"><label class="sr" for="co-txt">Pergunta pro coach</label><textarea id="co-txt" rows="1" placeholder="Pergunta pro coach…" enterkeyhint="send"></textarea><button class="pri" type="submit" id="co-env"${C.ocupado ? ' disabled' : ''}>Enviar</button></form>`;
}
function msgs() {
  if (!C.chat.length) return `<div class="co-sug">${SUG.map(s => `<button data-co="sug" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
  return C.chat.map(m => `<div class="msg ${m.role === 'user' ? 'u' : 'a'}${m.err ? ' e' : ''}">${m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : m.content ? md(m.content) : '<span class="digitando" aria-label="Digitando"><i></i><i></i><i></i></span>'}</div>`).join('')
    + (C.ocupado ? '' : `<div class="co-sug"><button data-co="limpar">Nova conversa</button></div>`);
}
const redesenha = () => { const c = $('#chat'); if (c) { c.innerHTML = msgs(); c.lastElementChild && c.lastElementChild.scrollIntoView({ block: 'end' }) } };

async function perguntar(q) {
  q = String(q || '').trim(); if (C.ocupado || !q) return;
  C.ocupado = true; C.chat.push({ role: 'user', content: q });
  const hist = C.chat.filter(m => !m.err).slice(-12).map(m => ({ role: m.role, content: m.content }));
  const a = { role: 'assistant', content: '' }; C.chat.push(a); lsSet(chave(), C.chat.filter(m => m !== a).slice(-30)); redesenha();
  const env = $('#co-env'); if (env) env.disabled = true;
  const sistema = C.ctx.contexto();
  try {
    if (temSupabase() && P.modo === 'supabase') {
      const r = await fetch(CF.chatEndpoint, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (await tokenSupabase()) }, body: JSON.stringify({ system: sistema, messages: hist }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Coach fora do ar.'); a.content = String(j.text || '');
    } else {
      if (!C.sample) try { C.sample = window.claude && window.claude.use ? await window.claude.use('sample') : null } catch (e) { }
      if (!C.sample) throw new Error('O coach precisa da versão na Vercel (com Supabase e a chave da API) ou do app aberto no claude.ai.');
      const inp = hist.map((m, i) => i === 0 ? { role: 'user', content: sistema + '\n\n---\n\n' + m.content } : m);
      const r = await C.sample(inp, { cache: false, onText: ({ text }) => { a.content = text; const el = document.querySelector('#chat .msg.a:last-of-type'); if (el) el.innerHTML = md(text) } });
      a.content = String((r && r.text) || a.content || '');
    }
    if (!a.content) throw new Error('Não consegui responder agora.');
  } catch (e) { a.content = e && e.code === 'rate_limited' ? 'Muita pergunta seguida. Espera um minutinho e tenta de novo.' : (e && e.message) || 'Não consegui responder agora.'; a.err = true }
  C.ocupado = false; lsSet(chave(), C.chat.slice(-30));
  const en = $('#co-env'); if (en) en.disabled = false;
  redesenha();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-co]'); if (!b) return;
  if (b.dataset.co === 'sug') perguntar(b.dataset.s);
  else if (b.dataset.co === 'limpar') { C.chat = []; lsSet(chave(), []); redesenha() }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-a-form=coach]'); if (!f) return; e.preventDefault();
  const t = $('#co-txt'), q = t.value; t.value = ''; t.style.height = ''; perguntar(q);
});
document.addEventListener('keydown', e => { if (e.target.id === 'co-txt' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.closest('form').requestSubmit() } });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'co-txt') { t.style.height = ''; t.style.height = Math.min(140, t.scrollHeight) + 'px' } });
