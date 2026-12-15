// PWA e dados: registro do service worker, aviso de versão nova,
// tela sempre ligada durante o treino (Wake Lock) e backup (exportar/importar).
// O app.js só importa este módulo e chama telaLigada() e backupCard().
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// chave dos dados de quem está logado (js/par.js: o dono dos dados antigos usa ficha.v1); o app.js passa em ligarPwa({chave})
const LS = () => (ui.chave ? ui.chave() : 'ficha.v1');
const FORMATO = 'ficha-de-treino', VERSAO_BACKUP = 1;

// Por padrão usa versões simples de aviso/modal; o app.js liga as dele (ligarPwa),
// que têm role="dialog", foco preso e devolvido, fundo inerte e o toast com Desfazer.
const ui = {
  aviso(t) {
    const el = $('#toast'); if (!el) return;
    el.textContent = t; el.classList.add('on');
    clearTimeout(ui.t); ui.t = setTimeout(() => el.classList.remove('on'), 2600);
  },
  modal(html) { $('#mbx').innerHTML = html; $('#modal').classList.add('on'); const f = $('#mbx').querySelector('button,input,textarea'); f && f.focus(); },
  fechar() { $('#modal').classList.remove('on'); }
};
export function ligarPwa(o) { Object.assign(ui, o); }
const aviso = t => ui.aviso(t), modal = html => ui.modal(html), fechar = () => ui.fechar();

/* ---------- service worker ---------- */
let atualizando = false;
function avisoVersao(sw) {
  let el = $('#atualizar');
  if (!el) {
    el = document.createElement('div'); el.id = 'atualizar'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>Nova versão disponível</span><button class="sm pri" data-a="sw-atualizar">Atualizar</button><button class="sm gh" data-a="sw-depois" aria-label="Agora não">✕</button>';
    document.body.appendChild(el);
  }
  el.sw = sw; el.classList.add('on');
}
async function registrar() {
  try {
    const reg = await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: new URL('../', import.meta.url).pathname });
    const controlada = () => !!navigator.serviceWorker.controller;
    if (reg.waiting && controlada()) avisoVersao(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && controlada()) avisoVersao(w); });
    });
    // Procura versão nova ao voltar para o app (no máximo 1x por hora).
    let ult = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - ult > 36e5) { ult = Date.now(); reg.update().catch(() => {}); }
    });
  } catch (e) { /* sem SW (ex.: navegador antigo, iframe): o app funciona igual, só sem offline */ }
}
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (atualizando) location.reload(); });
  document.readyState === 'complete' ? registrar() : addEventListener('load', registrar);
}

/* ---------- tela sempre ligada ---------- */
let trava = null, pedindo = false, quer = false;
export async function telaLigada(on) {
  quer = !!on;
  if (!quer) { const t = trava; trava = null; if (t) t.release().catch(() => {}); return; }
  if (trava || pedindo || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  pedindo = true;
  try {
    const t = await navigator.wakeLock.request('screen');
    if (!quer) { t.release().catch(() => {}); return; } // treino acabou enquanto pedia
    trava = t; t.addEventListener('release', () => { if (trava === t) trava = null; });
  } catch (e) { /* sem permissão ou bateria fraca: segue sem travar a tela */ }
  finally { pedindo = false; }
}
// O navegador solta a trava quando a aba some; pega de novo ao voltar.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && quer) telaLigada(true); });

/* ---------- backup ---------- */
export function backupCard() {
  return `<div class="card" id="backup"><h3>Seus dados</h3>
 <p class="mu sm-t">Tudo fica salvo neste aparelho. Exporte um backup de vez em quando ou para passar para outro celular.</p>
 <div class="row" style="margin-top:10px"><button data-a="bk-exp">Exportar dados</button><button data-a="bk-imp">Importar dados</button><button class="gh" data-a="bk-copiar">Copiar JSON</button></div>
 <input type="file" id="bk-arq" accept="application/json,.json" hidden></div>`;
}
const lerAtual = () => { try { return JSON.parse(localStorage.getItem(LS()) || 'null') } catch (e) { return null } };
const hoje = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const conta = d => `${d.S.length} ${d.S.length === 1 ? 'treino' : 'treinos'}, ${Object.keys(d.R.plans).length} ${Object.keys(d.R.plans).length === 1 ? 'ficha' : 'fichas'}`;

function montarBackup() {
  const d = lerAtual();
  if (!d || !d.R) return null;
  return JSON.stringify({ formato: FORMATO, versao: VERSAO_BACKUP, exportadoEm: new Date().toISOString(), dados: { R: d.R, S: Array.isArray(d.S) ? d.S : [] } }, null, 2);
}

// Confere o arquivo e devolve {R,S,data}. Aceita o backup exportado e o formato cru do localStorage ({R,S}).
export function validarBackup(obj) {
  const erro = m => { throw new Error(m) };
  const eObj = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!eObj(obj)) erro('o arquivo não é um backup da Ficha de treino.');
  if (obj.formato !== undefined && obj.formato !== FORMATO) erro('o arquivo não é um backup da Ficha de treino.');
  if (typeof obj.versao === 'number' && obj.versao > VERSAO_BACKUP) erro('backup de uma versão mais nova do app. Atualize o app e tente de novo.');
  const d = eObj(obj.dados) ? obj.dados : obj;
  const R = d.R, S = d.S;
  if (!eObj(R) || !eObj(R.plans)) erro('não encontrei as fichas no arquivo.');
  if (!Array.isArray(S)) erro('não encontrei os treinos no arquivo.');
  for (const [k, p] of Object.entries(R.plans))
    if (!eObj(p) || typeof p.n !== 'string' || !Array.isArray(p.items) || p.items.some(i => !eObj(i) || typeof i.ex !== 'string')) erro(`a ficha "${k}" está com formato estranho.`);
  if (R.week !== undefined && (!Array.isArray(R.week) || R.week.length !== 7)) erro('a rotina da semana está com formato estranho.');
  S.forEach((s, n) => {
    const ok = eObj(s) && typeof s.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date || '') && typeof s.start === 'number' && Array.isArray(s.items)
      && s.items.every(i => eObj(i) && typeof i.ex === 'string' && Array.isArray(i.sets) && i.sets.every(t => eObj(t) && typeof t.w === 'number' && typeof t.r === 'number'));
    if (!ok) erro(`o treino nº ${n + 1} está com formato estranho.`);
  });
  // vídeos só com link https e exercícios próprios com id e nome em texto (o resto seria ignorado ou quebraria a tela)
  const videos = eObj(R.videos) ? Object.fromEntries(Object.entries(R.videos).filter(([, v]) => typeof v === 'string' && /^https:\/\//i.test(v))) : {};
  const custom = Array.isArray(R.custom) ? R.custom.filter(x => eObj(x) && typeof x.id === 'string' && typeof x.n === 'string') : [];
  const R2 = { plans: R.plans, week: Array.isArray(R.week) ? R.week : [null, null, null, null, null, null, null], videos, custom };
  return { R: R2, S: S.slice().sort((a, b) => b.start - a.start), data: typeof obj.exportadoEm === 'string' ? obj.exportadoEm : null };
}

let pendente = null;
async function importarArquivo(f) {
  pendente = null;
  const falha = m => modal(`<h3>Não deu para importar</h3><p>${esc(m)}</p><p class="mu sm-t">Seus dados atuais não foram alterados.</p><div class="row" style="justify-content:flex-end"><button class="pri" data-a="m-x">Fechar</button></div>`);
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) return falha('Arquivo grande demais para ser um backup (mais de 5 MB).');
  let obj;
  try { obj = JSON.parse(await f.text()); } catch (e) { return falha('O arquivo não é um JSON válido.'); }
  try { pendente = validarBackup(obj); } catch (e) { return falha('Arquivo inválido: ' + e.message); }
  const atual = lerAtual();
  const quando = pendente.data && !isNaN(new Date(pendente.data)) ? ' de ' + new Date(pendente.data).toLocaleDateString('pt-BR') : '';
  const agora = atual && atual.R && atual.R.plans && Array.isArray(atual.S) ? ` (hoje tem ${conta(atual)})` : '';
  modal(`<h3>Importar backup${esc(quando)}?</h3><p id="bk-previa"><b>${esc(conta(pendente))}</b></p>
 <p class="mu sm-t">Isso substitui as fichas e o histórico deste aparelho${esc(agora)}. Um treino em andamento continua onde está.</p>
 <div class="row" style="margin-top:16px;justify-content:flex-end"><button data-a="m-x">Cancelar</button><button class="pri" data-a="bk-ok">Substituir dados</button></div>`);
}

function baixar(txt) {
  const url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `ficha-de-treino-${hoje()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  switch (b.dataset.a) {
    case 'sw-atualizar': { const el = $('#atualizar'); atualizando = true; el.classList.remove('on'); el.sw && el.sw.postMessage('pular-espera'); break; }
    case 'sw-depois': $('#atualizar').classList.remove('on'); break;
    case 'bk-exp': { const t = montarBackup(); if (!t) { aviso('Ainda não tem nada salvo para exportar.'); break; } baixar(t); aviso('Backup baixado'); break; }
    case 'bk-copiar': {
      const t = montarBackup(); if (!t) { aviso('Ainda não tem nada salvo para exportar.'); break; }
      try { await navigator.clipboard.writeText(t); aviso('JSON copiado'); }
      catch (e) { modal(`<h3>Copie o JSON</h3><p class="mu sm-t">Selecione tudo e copie.</p><textarea readonly style="min-height:220px;font-size:13px">${esc(t)}</textarea><div class="row" style="margin-top:12px;justify-content:flex-end"><button class="pri" data-a="m-x">Fechar</button></div>`); const ta = $('#mbx textarea'); ta.focus(); ta.select(); }
      break;
    }
    case 'bk-imp': { const i = $('#bk-arq'); if (i) { i.value = ''; i.click(); } break; }
    case 'bk-ok': {
      if (!pendente) break;
      const atual = localStorage.getItem(LS());
      try {
        if (atual) localStorage.setItem(LS() + '.antes-importar', atual); // cópia de segurança
        localStorage.setItem(LS(), JSON.stringify({ R: pendente.R, S: pendente.S, tp: Date.now() }));
        // semana, vídeos e exercícios próprios são dos dois (ficha.par): o backup vale também pra eles
        const par = JSON.parse(localStorage.getItem('ficha.par') || 'null');
        if (par) localStorage.setItem('ficha.par', JSON.stringify(Object.assign(par, { week: pendente.R.week, videos: pendente.R.videos, custom: pendente.R.custom, t: Date.now() })));
      } catch (e) { fechar(); aviso('Não consegui salvar: espaço cheio no aparelho.'); break; }
      sessionStorage.setItem('ficha.importou', conta(pendente));
      pendente = null; fechar(); location.reload();
      break;
    }
  }
});
document.addEventListener('change', ev => { if (ev.target.id === 'bk-arq') importarArquivo(ev.target.files && ev.target.files[0]); });

const importou = sessionStorage.getItem('ficha.importou');
if (importou) { sessionStorage.removeItem('ficha.importou'); setTimeout(() => aviso('Dados importados: ' + importou), 300); }
