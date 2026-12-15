// Tela de entrada: escolhe o perfil e digita o PIN (sem Supabase) ou entra com e-mail e senha (com Supabase).
import { USERS, UIDS, temSupabase, entrarSupabase } from './par.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);

let quem = null, pin = '', fim = null;
const caixa = () => $('#login');

function tela(html) {
  const el = caixa(); el.innerHTML = `<div class="lg-bx" role="dialog" aria-modal="true" aria-labelledby="lg-tt">${html}</div>`; el.hidden = false;
  document.body.classList.add('logando');
  const f = el.querySelector('[autofocus],input,button'); f && f.focus();
}
function perfis() {
  tela(`<h1 id="lg-tt">Quem vai treinar?</h1><p class="mu">Cada um tem a sua ficha e o seu histórico. A semana é dos dois.</p>
  <div class="lg-perfis">${UIDS.map(u => `<button data-lg="perfil" data-u="${esc(u)}"><b>${esc(USERS[u].nome)}</b><small>${USERS[u].mode === 'base' ? 'Começando agora' : 'Progressão dupla'}</small></button>`).join('')}</div>`);
}
function teclado() {
  const u = USERS[quem];
  tela(`<button class="gh lg-volta" data-lg="voltar">‹ Trocar perfil</button><h1 id="lg-tt">Oi, ${esc(u.nome)}</h1><p class="mu" id="lg-msg" role="status" aria-live="polite">Digite seu PIN</p>
  <div class="lg-pts" aria-hidden="true">${[...Array(tamPin())].map((_, i) => i).map(i => `<i class="${i < pin.length ? 'f' : ''}"></i>`).join('')}</div>
  <div class="lg-tec">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-lg="n" data-n="${n}">${n}</button>`).join('')}<span></span><button data-lg="n" data-n="0">0</button><button data-lg="apaga" aria-label="Apagar">⌫</button></div>`);
}
function formEmail(msg) {
  tela(`<h1 id="lg-tt">Entrar</h1><p class="mu" id="lg-msg" role="status" aria-live="polite">${esc(msg || 'Use o e-mail e a senha da sua conta.')}</p>
  <form class="lg-form" data-lg="form"><label class="lab" for="lg-em">E-mail</label><input id="lg-em" type="email" autocomplete="username" inputmode="email" required>
  <label class="lab" for="lg-se">Senha</label><input id="lg-se" type="password" autocomplete="current-password" required>
  <button class="pri cta" type="submit">Entrar</button></form>`);
}
const tamPin = () => Math.max(1, String(USERS[quem].pin || '').length);
function digita(n) {
  if (pin.length >= tamPin()) return;
  pin += n; atualizaPts();
  if (pin.length < String(USERS[quem].pin || '').length) return;
  if (pin === String(USERS[quem].pin)) { const u = quem; pin = ''; fecha(); fim(u); return }
  const pts = caixa().querySelector('.lg-pts'); pts.classList.remove('erro'); void pts.offsetWidth; pts.classList.add('erro');
  $('#lg-msg').textContent = 'PIN errado. Tenta de novo.'; try { navigator.vibrate && navigator.vibrate(120) } catch (e) { }
  pin = ''; setTimeout(atualizaPts, 350);
}
function atualizaPts() { caixa().querySelectorAll('.lg-pts i').forEach((i, k) => i.classList.toggle('f', k < pin.length)) }
function fecha() { const el = caixa(); el.hidden = true; el.innerHTML = ''; document.body.classList.remove('logando') }

// onEntrar(perfil) é chamado quando a pessoa entra. msg: aviso opcional (ex.: sessão expirou).
export function mostrarLogin(onEntrar, msg) {
  fim = onEntrar; quem = null; pin = '';
  if (temSupabase()) formEmail(msg); else perfis();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-lg]'); if (!b || !caixa() || caixa().hidden) return;
  const a = b.dataset.lg;
  if (a === 'perfil') { quem = b.dataset.u; pin = ''; if (!String(USERS[quem].pin || '')) { const u = quem; fecha(); fim(u) } else teclado() }
  else if (a === 'voltar') perfis();
  else if (a === 'n') digita(b.dataset.n);
  else if (a === 'apaga') { pin = pin.slice(0, -1); atualizaPts() }
});
document.addEventListener('keydown', e => {
  if (!caixa() || caixa().hidden || !quem || temSupabase()) return;
  if (/^\d$/.test(e.key)) digita(e.key); else if (e.key === 'Backspace') { pin = pin.slice(0, -1); atualizaPts() }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-lg=form]'); if (!f) return; e.preventDefault();
  const bt = f.querySelector('button'); bt.disabled = true; $('#lg-msg').textContent = 'Entrando…';
  const r = await entrarSupabase($('#lg-em').value.trim(), $('#lg-se').value);
  bt.disabled = false;
  if (r.erro) { $('#lg-msg').textContent = r.erro; return }
  fecha(); fim(r.perfil);
});
