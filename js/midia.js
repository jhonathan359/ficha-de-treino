// Mídia de execução: animação de 2 quadros (Everkinetic, copiado em assets/exercicios)
// com fallback de fotos do free-exercise-db (carregadas por URL, não ficam no repo),
// e o bloco do player do YouTube (js/video.js).
import {blocoVideo,validarLink,iframe} from './video.js';
import {temBoneco,boneco} from './anim.js';
export {blocoVideo};

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FEDB='https://raw.githubusercontent.com/yuhonas/free-exercise-db/1970b4a8326c2e2f65d289aca7f9b7420fddf48e/exercises/';
const EK_URL='https://github.com/everkinetic/data',EK_LIC='https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br',FEDB_URL='https://github.com/yuhonas/free-exercise-db';

// nosso_id: [tem Everkinetic local, id no free-exercise-db, nota quando a ilustração é aproximada]
// Fonte do mapeamento: docs/mapa-midia.json
const M={
 'supino':[1,'Barbell_Bench_Press_-_Medium_Grip'],
 'supino-incl-h':[1,'Incline_Dumbbell_Press'],
 'crucifixo':[1,'Dumbbell_Flyes'],
 'crossover':[1,'Cable_Crossover'],
 'flexao':[1,'Pushups'],
 'puxada':[0,'Wide-Grip_Lat_Pulldown'],
 'remada-curvada':[1,'Bent_Over_Barbell_Row','a ilustração usa pegada supinada'],
 'remada-baixa':[1,'Seated_Cable_Rows'],
 'remada-unil':[0,'One-Arm_Dumbbell_Row'],
 'barra-fixa':[1,'Pullups'],
 'terra':[1,'Barbell_Deadlift'],
 'desenvolvimento':[1,'Dumbbell_Shoulder_Press','a ilustração mostra um braço por vez'],
 'elevacao-lat':[1,'Side_Lateral_Raise'],
 'face-pull':[0,'Face_Pull'],
 'rosca-direta':[1,'Barbell_Curl'],
 'rosca-alt':[1,'Dumbbell_Alternate_Bicep_Curl'],
 'rosca-martelo':[1,'Hammer_Curls'],
 'triceps-polia':[1,'Triceps_Pushdown_-_Rope_Attachment'],
 'triceps-frances':[1,'Seated_Triceps_Press'],
 'mergulho':[1,'Dips_-_Triceps_Version'],
 'agachamento':[1,'Barbell_Full_Squat'],
 'leg-press':[1,'Leg_Press'],
 'extensora':[1,'Leg_Extensions'],
 'flexora':[1,'Lying_Leg_Curls'],
 'stiff':[1,'Stiff-Legged_Barbell_Deadlift','a ilustração é do terra romeno, bem parecido'],
 'afundo':[1,'Dumbbell_Lunges'],
 'hip-thrust':[0,'Barbell_Hip_Thrust'],
 'panturrilha':[1,'Standing_Calf_Raises'],
 'prancha':[1,'Plank','a ilustração é da prancha lateral'],
 'abd-infra':[1,'Flat_Bench_Lying_Leg_Raise']
};

const fontes=id=>{const m=M[id];if(!m)return temBoneco(id)?['anim']:[];return(m[0]?['ilu']:[]).concat(m[1]?['foto']:[])};
const quadros=(id,f)=>f==='ilu'?[0,1].map(n=>`assets/exercicios/${id}/${n}.svg`):[0,1].map(n=>FEDB+M[id][1]+'/'+n+'.jpg');
export const temMidia=id=>fontes(id).length>0;

let pref='ilu';// fonte escolhida no seletor do modal (vale para a sessão)
const escolha=id=>{const f=fontes(id);return f.includes(pref)?pref:f[0]};

const HALTER='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/></svg>';
const vazio=(txt)=>`<div class="anim-vz">${HALTER}${txt?`<span>${esc(txt)}</span>`:''}</div>`;

// Figura com os 2 quadros. tam: 'g' (modal), 'p' (miniatura animada), 'e' (miniatura estática)
function figura(x,f,tam){
 const nome=x.n||x.id;
 if(f==='anim')return `<div class="anim anim-${tam} f-anim"><div class="anim-q">${boneco(x.id,tam==='g',esc(nome+': animação da execução'))}</div>${tam==='g'?`<button class="anim-pp" data-a="mid-pp" aria-pressed="false" aria-label="Pausar animação">${PAUSA}</button>`:''}</div>`;
 if(!f)return `<div class="anim anim-${tam} sem">${vazio(tam==='g'?'Sem ilustração para este exercício. Que tal colar um vídeo aqui embaixo?':'')}</div>`;
 const [a,b]=quadros(x.id,f),rot=f==='ilu'?['relaxado','contraído']:['início','fim'];
 // miniatura do treino: o src só entra depois do primeiro quadro (soltarMiniaturas), o decode dos SVGs não atrasa a tela
 const img=(src,i)=>`<img class="q q${i}" ${tam==='p'?'data-src':'src'}="${esc(src)}" alt="${i&&tam!=='g'?'':esc(nome+': '+rot[i])}" ${tam==='g'?'':'loading="lazy" '}decoding="async" data-mid${i&&tam!=='g'?' aria-hidden="true"':''}>`;
 return `<div class="anim anim-${tam} f-${f}"><div class="anim-q">${img(a,0)}${tam!=='e'?img(b,1):''}</div>${vazio(tam==='g'?'Não deu pra carregar a imagem (sem internet?).':'')}
  ${tam==='g'?`<div class="anim-rot" aria-hidden="true"><span>${rot[0]}</span><span>${rot[1]}</span></div><button class="anim-pp" data-a="mid-pp" aria-pressed="false" aria-label="Pausar animação">${PAUSA}</button>`:''}</div>`;
}
const PAUSA='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-pa" d="M8 5v14M16 5v14"/><path class="i-pl" d="M7 5l12 7-12 7z"/></svg>';

function credito(f,id){
 const n=M[id]&&M[id][2];
 if(f==='anim')return 'Animação: desenho próprio do app.';
 const c=f==='ilu'?`Ilustrações: <a href="${EK_URL}" target="_blank" rel="noopener">Everkinetic</a>, <a href="${EK_LIC}" target="_blank" rel="noopener">CC BY-SA 4.0</a>`
  :f==='foto'?`Fotos: <a href="${FEDB_URL}" target="_blank" rel="noopener">free-exercise-db</a>`:'';
 return (f==='ilu'&&n?`<span>Aproximação: ${esc(n)}.</span> `:'')+c;
}

// Mídia grande do topo do modal.
export function midiaModal(x){
 const fs=fontes(x.id),f=escolha(x.id);
 const sel=fs.length>1?`<div class="mid-sel" role="group" aria-label="Tipo de mídia">${fs.map(k=>`<button class="sm${k===f?' on':''}" data-a="mid-fonte" data-f-mid="${k}" data-e="${esc(x.id)}" aria-pressed="${k===f}">${k==='ilu'?'Ilustração':'Foto'}</button>`).join('')}</div>`:'';
 return `<div class="mid" id="mid">${figura(x,f,'g')}<div class="row mid-rod">${sel}<span class="sp"></span><small class="mid-cr">${credito(f,x.id)}</small></div></div>`;
}

// Miniatura que abre o modal. animada=true no card do treino; false na biblioteca.
export function miniatura(x,animada){
 const f=escolha(x.id);
 return figura(x,f,animada?'p':'e');
}

// Miniaturas do treino: o src só entra depois que a tela pintou, e só para as que estão perto da tela
// (Limite de Doherty: decodificar 12 SVGs no "Começar treino" passava dos 100 ms com CPU 4x; o loading="lazy"
// do navegador tem margem grande demais e carregava todas). O IntersectionObserver não força layout.
let io=null;
const dar=i=>{if(i.dataset.src){i.src=i.dataset.src;i.removeAttribute('data-src')}};
export function soltarMiniaturas(){
 if(!('IntersectionObserver' in window)){requestAnimationFrame(()=>setTimeout(()=>document.querySelectorAll('img[data-mid][data-src]').forEach(dar),0));return}
 io=io||new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);dar(e.target)}}),{rootMargin:'200px 0px'});
 io.disconnect();document.querySelectorAll('img[data-mid][data-src]').forEach(i=>io.observe(i));
}

// Liga eventos. ctx: {R:()=>R, saveR, render, toast, info}
const MID={};
export function ligarMidia(ctx){
 const ja=!!MID.ctx;MID.ctx=ctx;if(ja)return;
 // imagem que falhar (offline, link fora do ar) vira o estado sem mídia, sem ícone quebrado
 document.addEventListener('error',e=>{
  const t=e.target;if(!t||t.tagName!=='IMG')return;
  if(t.hasAttribute('data-mid'))t.closest('.anim')?.classList.add('falhou');
  else if(t.hasAttribute('data-yt-capa'))t.remove();
 },true);
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a;
  if(a==='mid-pp'){const an=b.closest('.anim'),p=an.classList.toggle('pausado');b.setAttribute('aria-pressed',p);b.setAttribute('aria-label',p?'Tocar animação':'Pausar animação')}
  else if(a==='mid-fonte'){pref=b.dataset.fMid;const x=MID.ctx.exById(b.dataset.e);const m=document.getElementById('mid');if(m){m.outerHTML=midiaModal(x);document.querySelector(`#mid [data-f-mid="${pref}"]`)?.focus()}}
  else if(a==='yt-play'){const w=b.closest('.yt'),f=iframe(b.dataset.yt,b.dataset.start);if(!f)return;w.innerHTML=f;w.classList.add('tocando');w.querySelector('iframe')?.focus()}
  else if(a==='yt-rm')salvarVideo(b.dataset.e,'');
 });
 document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='vurl'){e.preventDefault();e.target.closest('.vid')?.querySelector('[data-a=save-v]')?.click()}});
}

// Salva o link colado (R.videos[id]); com erro, mantém o modal aberto e explica.
export function salvarVideo(id,txt){
 const c=MID.ctx,R=c.R();
 if(txt==null){const el=document.getElementById('vurl');txt=el?el.value:''}
 const v=validarLink(txt);
 if(!v.ok){const el=document.getElementById('vurl'),er=document.getElementById('verr');
  if(er){er.textContent=v.erro;el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby','verr');el.focus()}else c.toast(v.erro);return}
 if(v.url)R.videos[id]=v.url;else delete R.videos[id];
 c.saveR();c.render();c.info(id);c.toast(v.url?'Vídeo salvo':'Vídeo removido');
}
