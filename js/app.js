import {MUS,DIAS,LIB,it,DEF} from './dados.js';
import {midiaModal,miniatura,blocoVideo,ligarMidia,salvarVideo,soltarMiniaturas} from './midia.js';
import {telaLigada,backupCard,ligarPwa} from './pwa.js';
import {registrar,nivelMovimento,abaPreferida,ligarUso} from './uso.js';
import './movimento.js';
import {ligarGestos,G} from './gestos.js';
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let R=JSON.parse(JSON.stringify(DEF)),S=[],active=null,view='hoje',libQ='',libM='Todos',progEx=null,pick=null;
let menuIx=-1;const abertas=new Set();
let mode='local',DB=null,base='',rest=null,restIv=null,clockIv=null;

const LS='ficha.v1',LSA='ficha.ativo';
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const cache=()=>lsSet(LS,{R,S});
const q={};
const put=(id,obj)=>{cache();if(mode!=='db')return;const v=JSON.parse(JSON.stringify(obj));q[id]=(q[id]||Promise.resolve()).then(()=>DB.doc(base+'/'+id).set(v)).catch(e=>toast('Não consegui salvar na nuvem: '+(e&&e.message||e)))};
const drop=id=>{cache();if(mode!=='db')return;q[id]=(q[id]||Promise.resolve()).then(()=>DB.doc(base+'/'+id).delete()).catch(()=>{})};
const saveR=()=>put('routine',R);
/* gravações do treino em andamento são agrupadas e feitas depois do quadro pintado (o toque não espera o localStorage) */
const pend={};let pendT=0;
const gravar=()=>{clearTimeout(pendT);pendT=0;for(const k in pend){lsSet(k,pend[k]);delete pend[k]}};
const lsDepois=(k,v)=>{pend[k]=v;if(!pendT){pendT=setTimeout(gravar,300);requestAnimationFrame(()=>setTimeout(gravar,0))}};
const saveA=()=>{lsDepois(LSA,active);telaLigada(!!active)};

const allEx=()=>LIB.concat(R.custom||[]);
let exM=null,exC=null;// índice id → exercício (refeito quando R.custom muda)
const exById=id=>{const c=R.custom||[];if(!exM||exC!==c||exM.n!==c.length){exM=new Map(allEx().map(e=>[e.id,e]));exM.n=c.length;exC=c}return exM.get(id)||{id,n:'Exercício removido',m:'—',eq:'',s:[],e:[]}};
const pad=n=>String(n).padStart(2,'0');
const dkey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pdate=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
// formatadores criados uma vez (toLocaleString cria um Intl novo a cada chamada: era o grosso do tempo do Progresso)
const DF=new Intl.DateTimeFormat('pt-BR',{weekday:'short',day:'2-digit',month:'short'}),NF=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:3}),fdC=new Map();
const fmtD=k=>{let v=fdC.get(k);if(v==null){v=DF.format(pdate(k));fdC.set(k,v)}return v};
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:0};
const e1=(w,r)=>w>0&&r>0?(r===1?w:w*(1+Math.min(r,15)/30)):0;
const kg=n=>NF.format(Math.round(n*10)/10);
const mmss=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+pad(s%60)};
const hms=s=>{s=Math.max(0,Math.round(s));return s<3600?mmss(s):Math.floor(s/3600)+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60)};
const dur=ms=>{const m=Math.round(Math.max(0,ms)/60000);return m<60?m+' min':Math.floor(m/60)+':'+pad(m%60)+' h'};
const ton=x=>x<1000?kg(x)+' kg':kg(x/1000)+' t';
const fmtIn=n=>String(Math.round(n*100)/100).replace('.',',');
const pnum=v=>{const t=String(v??'').trim().replace(/\s/g,'').replace(',','.');return /^\d+(\.\d+)?$|^\.\d+$/.test(t)?+t:NaN};
const isBW=x=>x.eq==='Peso corporal';
const fold=t=>String(t||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const range=r=>{const p=String(r).split('-').map(num);return{lo:p[0]||0,hi:p[1]||p[0]||0}};
const vidUrl=x=>{const u=R.videos[x.id]||x.v;return u&&/^https:\/\//.test(u)?u:'https://www.youtube.com/results?search_query='+encodeURIComponent(x.n+' execução correta')};

function toast(t,undo){const el=$('#toast');el.innerHTML=`<span>${esc(t)}</span>${undo?'<button data-a="undo">Desfazer</button>':''}`;toast.u=undo||null;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>{el.classList.remove('on');toast.u=null},undo?5000:2600)}
const sr=t=>{const el=$('#sr');if(el){el.textContent='';setTimeout(()=>el.textContent=t,50)}};
const fora=()=>[document.querySelector('.wrap'),document.querySelector('nav'),$('#rest'),$('#toast'),$('#atualizar')];
function modal(html){
 const m=$('#modal'),bx=$('#mbx');if(!m.classList.contains('on')){modal.ret=document.activeElement;modal.retK=fkey(modal.ret)}
 bx.innerHTML=html;bx.setAttribute('role','dialog');bx.setAttribute('aria-modal','true');
 const h=bx.querySelector('h2,h3');if(h){h.id=h.id||'m-tt';bx.setAttribute('aria-labelledby',h.id)}else bx.removeAttribute('aria-labelledby');
 m.classList.add('on');document.body.classList.add('mo');inerte();
 const f=bx.querySelector('button,input,select,textarea,a[href]');f&&f.focus();
}
// Limite de Doherty: inert recalcula o estilo da página toda (~15 ms com CPU 4x); entra logo depois do 1º quadro do modal.
// Nesse meio-tempo o fundo do modal já segura o toque e o foco já está dentro dele.
function inerte(){const v=modal.v=(modal.v||0)+1;requestAnimationFrame(()=>setTimeout(()=>{if(modal.v===v&&$('#modal').classList.contains('on'))fora().forEach(e=>e&&(e.inert=true))},0))}
// fechar passa pelo gestos.js: o detalhe encolhe de volta ao card de origem
function closeM(){G.fechar(closeM0)}
function closeM0(){
 const m=$('#modal');if(!m.classList.contains('on'))return;modal.v=(modal.v||0)+1;m.classList.remove('on');document.body.classList.remove('mo');fora().forEach(e=>e&&(e.inert=false));
 // quem abriu pode ter sido redesenhado enquanto o modal estava aberto: procura o equivalente pela mesma chave do render()
 let r=modal.ret;const k=modal.retK;modal.ret=modal.retK=null;
 if(r&&!r.isConnected&&k){try{r=$('#app').querySelector(k)}catch(e){r=null}}
 if(r&&r.isConnected&&r!==document.body)r.focus({preventScroll:true});
}
function ask(msg,yes,fn){ask.fn=fn;modal(`<h3>${esc(msg)}</h3><div class="row" style="margin-top:16px;justify-content:flex-end"><button data-a="m-x">Cancelar</button><button class="dg" data-a="ask-ok">${esc(yes)}</button></div>`)}

/* histórico */
/* índice por exercício (última sessão, melhor 1RM, pontos do gráfico), refeito só quando o histórico muda */
let IX=null;
function hist(){
 const k=S.length+'|'+(S[0]&&S[0].id)+'|'+(S.length&&S[S.length-1].id);if(IX&&IX.S===S&&IX.k===k)return IX.m;
 const m=new Map();
 for(const s of S){const vistos=new Set();for(const i of s.items){let e=m.get(i.ex);if(!e){e={last:null,best:0,pts:null};m.set(i.ex,e)}
  if(!vistos.has(i.ex)){vistos.add(i.ex);if(!e.last&&i.sets.length)e.last=i.sets}for(const t of i.sets)e.best=Math.max(e.best,e1(t.w,t.r))}}
 IX={S,k,m};return m;
}
function lastFor(ex,skip){if(skip){for(const s of S){if(s.id===skip)continue;const i=s.items.find(i=>i.ex===ex);if(i&&i.sets.length)return i.sets}return null}const e=hist().get(ex);return e?e.last:null}
function bestFor(ex){const e=hist().get(ex);return e?e.best:0}
function suggest(ex,reps){
 const last=lastFor(ex);if(!last)return'Primeira vez: escolha uma carga em que sobrem 2 reps no tanque.';
 const{lo,hi}=range(reps);const w=Math.max(...last.map(s=>s.w));const top=last.filter(s=>s.w===w);
 if(!w)return`Última: ${last.map(s=>s.r).join(', ')} reps. Tente +1 rep por série.`;
 const inc=exById(ex).eq==='Barra'||exById(ex).eq==='Máquina'?2.5:2;
 if(hi&&top.every(s=>s.r>=hi))return`Bateu ${hi} reps em tudo: sobe pra ${kg(w+inc)} kg.`;
 if(lo&&top.some(s=>s.r<lo))return`Ficou abaixo de ${lo} reps: mantém ${kg(w)} kg (ou tira ${kg(inc)}).`;
 return`Mantém ${kg(w)} kg e busca +1 rep até chegar em ${hi}.`;
}
function weekDone(){const now=new Date(),st=new Date(now);st.setDate(now.getDate()-now.getDay());const k0=dkey(st);return S.filter(s=>s.date>=k0)}
function streak(){const ws=new Set(S.map(s=>{const d=pdate(s.date);d.setDate(d.getDate()-d.getDay());return dkey(d)}));let n=0;const d=new Date();d.setDate(d.getDate()-d.getDay());if(!ws.has(dkey(d)))d.setDate(d.getDate()-7);while(ws.has(dkey(d))){n++;d.setDate(d.getDate()-7)}return n}
const vol=s=>s.items.reduce((a,i)=>a+i.sets.reduce((b,t)=>b+t.w*t.r,0),0);

/* views */
function fkey(el){
 const app=$('#app');if(!el||el===app||!app.contains(el))return null;
 if(el.id)return'#'+CSS.escape(el.id);
 const at=['a','f','m','e','p','d','s','dir'].filter(k=>el.dataset[k]!=null).map(k=>`[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('');
 if(!at)return null;
 let pre='';for(const k of['p','ix','si']){const c=el.parentElement&&el.parentElement.closest(`[data-${k}]`);if(c&&app.contains(c))pre+=`[data-${k}="${CSS.escape(c.dataset[k])}"] `}
 return pre+at;
}
function render(){
 document.querySelectorAll('nav a').forEach(a=>{a.classList.toggle('on',a.dataset.v===view);a.dataset.v===view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
 clearInterval(clockIv);if(drawChart.ro){drawChart.ro.disconnect();drawChart.ro=null}
 const app=$('#app'),fk=render.next||fkey(document.activeElement);render.next=null;
 const v=render.v=(render.v||0)+1,lote=view==='hoje'&&active&&render.lote?cardsVisiveis():0;render.lote=false;
 app.innerHTML=view==='semana'?vSemana():view==='exercicios'?vLib():view==='progresso'?vProg():(active?vAtivo(lote||Infinity):vHoje());
 render.just=null;
 if(lote&&active.items.length>lote)requestAnimationFrame(()=>setTimeout(()=>resto(v,lote),0));
 if(view==='hoje'&&active)soltarMiniaturas();
 if(fk&&!$('#modal').classList.contains('on')){let el=null;try{el=app.querySelector(fk)}catch(e){}el&&el.focus({preventScroll:true})}
 if(view==='progresso')drawChart();
 if(view==='hoje'&&active){const tick=()=>{const c=$('#clk');c&&(c.textContent=hms((Date.now()-active.start)/1000))};tick();clockIv=setInterval(tick,1000)}
}
function vWeekStrip(){
 const now=new Date(),st=new Date(now);st.setDate(now.getDate()-now.getDay());
 const done=new Set(S.map(s=>s.date));
 return `<div class="week">${DIAS.map((d,i)=>{const x=new Date(st);x.setDate(st.getDate()+i);const k=dkey(x);const p=R.week[i];return`<div class="dy${k===dkey(now)?' td':''}${done.has(k)?' dn':''}">${esc(d.slice(0,3))}<b>${p&&R.plans[p]?esc(p):'—'}</b><i>${done.has(k)?'feito':p&&R.plans[p]?'treino':'descanso'}</i></div>`}).join('')}</div>`;
}
function vHoje(){
 const d=new Date(),dow=d.getDay();
 const pid=pick&&R.plans[pick]?pick:(R.week[dow]&&R.plans[R.week[dow]]?R.week[dow]:null);
 const p=pid&&R.plans[pid];
 const wd=weekDone(),planned=R.week.filter(x=>x&&R.plans[x]).length;
 const hero=p?`<div class="hero"><div class="hero-t"><div class="mu">${esc(DIAS[dow])}${pick&&pick!==R.week[dow]?' · trocado':''} · ${p.items.length} exercícios</div><button class="trocar" data-a="trocar" aria-haspopup="dialog">Trocar treino</button></div><h2>${esc(p.n)}</h2><ol>${p.items.map(i=>`<li>${esc(exById(i.ex).n)} <span class="mu">${i.sets}×${esc(i.reps)}</span></li>`).join('')}</ol></div>
  <div class="cta-fixa"><button class="pri cta" data-a="start" data-p="${esc(pid)}">Começar treino</button></div>`
  :`<div class="hero"><div class="mu">${esc(DIAS[dow])}</div><h2>Dia de descanso</h2><p>Recuperar também é treino. Se quiser treinar mesmo assim, escolha uma ficha.</p></div>
  <div class="cta-fixa"><button class="pri cta" data-a="trocar" aria-haspopup="dialog">Escolher um treino</button></div>`;
 const recent=S.slice(0,3);
 return `${vWeekStrip()}${hero}
 <div class="stats"><div class="st"><b>${new Set(wd.map(s=>s.date)).size}/${planned}</b><span>treinos na semana</span></div><div class="st"><b>${streak()}</b><span>semanas seguidas</span></div><div class="st"><b>${ton(wd.reduce((a,s)=>a+vol(s),0))}</b><span>volume na semana</span></div></div>
 <div class="card"><h3>Últimos treinos</h3>${recent.length?recent.map(s=>`<div class="hs row"><b>${esc(s.name)}</b><span class="sp"></span><span class="mu sm-t">${esc(fmtD(s.date))} · ${dur(s.end-s.start)}</span></div>`).join(''):'<div class="empty">Nenhum treino registrado ainda. O primeiro é o mais difícil — bora.</div>'}</div>`;
}
/* Lei de Hick: a troca de treino fica num controle só, que abre a lista */
function trocar(){
 const d=new Date().getDay(),pid=pick&&R.plans[pick]?pick:R.week[d];
 modal(`<h2>Trocar treino</h2><p class="mu sm-t">Hoje é ${esc(DIAS[d])}. Escolha a ficha que vai fazer.</p><div class="lista">${Object.entries(R.plans).map(([k,v])=>`<button data-a="pick" data-p="${esc(k)}" aria-pressed="${k===pid}"><b>${esc(v.n)}</b><small>${v.items.length} exercícios${k===R.week[d]?' · ficha do dia':''}</small></button>`).join('')}
 <button data-a="start-free"><b>Treino livre</b><small>Começa vazio e você adiciona os exercícios</small></button></div>
 <button class="gh" data-a="m-x" style="width:100%;margin-top:8px">Cancelar</button>`);
}
/* registro de séries */
function autoV(i,si,f,pv,bw){
 for(let k=si-1;k>=0;k--){const v=String(i.sets[k][f]??'').trim();if(v!=='')return v}
 if(pv&&(pv.w>0||bw))return f==='w'?(pv.w>0?fmtIn(pv.w):''):String(pv.r);
 return'';
}
const phV=(i,si,f,pv,bw)=>autoV(i,si,f,pv,bw)||(f==='w'?(bw?'0':'kg'):String(i.reps||'reps'));
function refreshPh(ix){const i=active.items[ix];if(!i)return;const bw=isBW(exById(i.ex)),prev=lastFor(i.ex)||[];i.sets.forEach((t,si)=>['w','r'].forEach(f=>{const el=$('#'+f+'-'+ix+'-'+si);if(el)el.placeholder=phV(i,si,f,prev[si],bw)}))}
function cursor(){
 const its=active.items;if(!its.length)return null;const c=Math.min(active.cur||0,its.length-1);
 for(let k=0;k<its.length;k++){const ix=(c+k)%its.length,si=its[ix].sets.findIndex(t=>!t.done);if(si>=0)return{ix,si}}
 return null;
}
function progresso(){
 const its=active.items,tot=its.reduce((n,i)=>n+i.sets.length,0),feitas=its.reduce((n,i)=>n+i.sets.filter(t=>t.done).length,0),c=cursor();
 return{txt:its.length?`Exercício ${c?c.ix+1:its.length}/${its.length} · ${feitas}/${tot} séries`:'Adicione um exercício',pct:tot?feitas/tot*100:0};
}
function setRows(i,ix,prev,cur){
 const bw=isBW(exById(i.ex)),op=i.sets.findIndex(t=>!t.done);
 const rows=i.sets.map((t,si)=>{const pv=prev[si],open=si===op,key=ix+'-'+si;
  const inp=(f,lab,im)=>`<input id="${f}-${key}" inputmode="${im}" data-f="${f}" value="${esc(t[f])}" placeholder="${esc(phV(i,si,f,pv,bw))}" aria-label="${lab} série ${si+1}" autocomplete="off">`;
  const stp=(f,lab,im)=>open?`<div class="stp" role="group" aria-label="${lab}"><button class="sb" data-a="step" data-k="${f}" data-d="-1" aria-label="Diminuir ${lab.toLowerCase()}">−</button><label class="sv">${inp(f,lab,im)}<small>${f==='w'?'kg':'reps'}</small></label><button class="sb" data-a="step" data-k="${f}" data-d="1" aria-label="Aumentar ${lab.toLowerCase()}">+</button></div>`:inp(f,lab,im);
  return`<div class="set${t.done?' ok':''}${open?' open':''}${cur&&cur.ix===ix&&cur.si===si?' cur':''}${t.pr?' pr':''}${render.just===key?' just':''}" data-si="${si}" role="group" aria-label="Série ${si+1}${t.done?' (feita)':''}">
   <span class="n">${si+1}</span><span class="pv">${open?'Anterior: ':''}${pv?kg(pv.w)+' × '+pv.r:'—'}${t.pr?' <b class="prt">Recorde</b>':''}</span>
   <div class="fw">${stp('w','Carga','decimal')}</div><div class="fr">${stp('r','Repetições','numeric')}</div>
   <button class="ck" data-a="check" aria-pressed="${!!t.done}" aria-label="${t.done?'Desmarcar':'Concluir'} série ${si+1}">✓</button></div>`}).join('');
 return`${i.sets.some(t=>t.pr)?`<span class="selo${i.sets.some(t=>t.pr&&render.just===ix+'-'+i.sets.indexOf(t))?' just':''}">Recorde!</span>`:''}<div class="sets"><div class="set hd" aria-hidden="true"><span>#</span><span>Anterior</span><span>kg</span><span>reps</span><span></span></div>${rows}</div>`;
}
/* Limite de Doherty: ao começar o treino, o 1º quadro leva só a barra e os cards que cabem na tela;
   o resto (e o card de adicionar, com ~30 opções) entra no quadro seguinte (resto). n = quantos cards montar. */
function vAtivo(n=Infinity){
 const a=active,pg=progresso(),cur=cursor(),tudo=n>=a.items.length;
 return `<div class="bar"><div class="bl"><div class="bt"><span class="clock" id="clk">0:00</span><span class="lab bn">${esc(a.name)}</span></div><div class="lab" id="bpg">${pg.txt}</div></div><i class="bpg" style="width:${pg.pct}%"></i></div>
 ${a.items.slice(0,n).map((i,ix)=>cardEx(i,ix,cur)).join('')}
 ${tudo?cauda():''}
 ${barraAcao(cur)}`;
}
// cards ex. têm ~420px; abaixo da barra do treino cabem (altura - 140) / 420 deles
const cardsVisiveis=()=>Math.max(1,Math.ceil((innerHeight-140)/420));
function resto(v,n){
 const ac=$('#acao');
 if(render.v!==v||view!=='hoje'||!active||!ac)return;// a tela já foi redesenhada inteira
 const cur=cursor(),t=document.createElement('template');
 t.innerHTML=active.items.slice(n).map((i,k)=>cardEx(i,n+k,cur)).join('')+cauda();
 [...t.content.children].forEach(el=>el.setAttribute('data-lote',''));// js/movimento.js: não é tela nova, sem cascata
 ac.before(t.content);soltarMiniaturas();
}
function cauda(){
 const a=active;
 return `<div class="card"><label class="lab" for="addex">Adicionar exercício</label><div class="row"><select id="addex" class="sp">${exOpts('')}</select><button data-a="add-ex">Adicionar</button></div>
 <label class="lab" for="note" style="display:block;margin-top:12px">Anotações do treino</label><textarea id="note" data-f="note" placeholder="Como foi? Dor, energia, ajuste de banco…">${esc(a.note||'')}</textarea>
 <div class="row" style="margin-top:12px"><span class="sp"></span><button class="gh" data-a="cancel">Descartar treino</button></div></div>`;
}
/* card do exercício: à vista só o essencial (séries, −/+, ✓); o resto fica no menu ⋯ */
function cardEx(i,ix,cur){
 const x=exById(i.ex);
 return`<div class="card ex" data-ix="${ix}">
  <div class="row"><button class="ex-mini" data-a="info" data-e="${esc(i.ex)}" aria-label="Ver execução de ${esc(x.n)}">${miniatura(x,true)}</button><h3><button data-a="info" data-e="${esc(i.ex)}">${esc(x.n)}</button></h3><button class="mais" data-a="menu" aria-expanded="${menuIx===ix}" aria-controls="mn-${ix}" aria-label="Mais opções de ${esc(x.n)}">⋯</button></div>
  <div class="mu sm-t">${esc(x.m)} · meta ${i.target}×${esc(i.reps)} · descanso ${i.rest}s</div>
  <div class="sug">${esc(suggest(i.ex,i.reps))}</div>
  <div class="ex-corpo">${corpoEx(i,ix,cur)}</div></div>`;
}
function corpoEx(i,ix,cur){
 const x=exById(i.ex);
 return (menuIx===ix?`<div class="ex-menu" id="mn-${ix}" role="group" aria-label="Opções de ${esc(x.n)}"><button data-a="add-set">+ Série</button><button data-a="rm-set"${i.sets.length>1?'':' disabled'}>− Série</button><a class="bt" href="${esc(vidUrl(x))}" target="_blank" rel="noopener">Vídeo</a><button class="dg" data-a="rm-ex">Tirar exercício</button></div>`:'')+setRows(i,ix,lastFor(i.ex)||[],cur);
}
/* Lei de Fitts: a ação da vez (✓ da série atual) e o Finalizar ficam grandes, na zona do polegar */
function barraAcao(cur){
 if(!active.items.length)return'<div class="acao-fixa" id="acao"><button class="pri cta" data-a="finish">Finalizar treino</button></div>';
 if(!cur)return'<div class="acao-fixa" id="acao"><button class="pri cta" data-a="finish">Tudo feito · Finalizar treino</button></div>';
 const x=exById(active.items[cur.ix].ex);
 return`<div class="acao-fixa" id="acao"><button class="pri cta" data-a="check-cur" aria-label="Concluir série ${cur.si+1} de ${esc(x.n)}"><span>✓ Concluir série ${cur.si+1}</span><small>${esc(x.n)}</small></button><button class="fin" data-a="finish">Finalizar</button></div>`;
}
/* Limite de Doherty: durante o treino, só redesenha os cards que mudaram (e a barra), não a tela toda */
function parcial(ixs){
 const app=$('#app');
 if(view!=='hoje'||!active||!app.querySelector('.bar')){render();return}
 const fk=render.next||fkey(document.activeElement);render.next=null;
 const cur=cursor();
 new Set(ixs).forEach(ix=>{if(ix==null||ix<0)return;const el=app.querySelector(`.card.ex[data-ix="${ix}"]>.ex-corpo`),i=active.items[ix];
  if(el&&i){el.innerHTML=corpoEx(i,ix,cur);const mb=el.parentElement.querySelector('[data-a=menu]');mb&&mb.setAttribute('aria-expanded',String(menuIx===ix))}});
 const pg=progresso(),bp=$('#bpg'),bb=app.querySelector('.bpg');if(bp)bp.textContent=pg.txt;if(bb)bb.style.width=pg.pct+'%';
 const ac=$('#acao');if(ac)ac.outerHTML=barraAcao(cur);
 render.just=null;
 if(fk&&!$('#modal').classList.contains('on')){let el=null;try{el=app.querySelector(fk)}catch(e){}el&&el.focus({preventScroll:true})}
}
function exOpts(sel){return MUS.map(m=>{const xs=allEx().filter(x=>x.m===m&&(!x.del||x.id===sel));return xs.length?`<optgroup label="${esc(m)}">${xs.map(x=>`<option value="${esc(x.id)}"${x.id===sel?' selected':''}>${esc(x.n)}</option>`).join('')}</optgroup>`:''}).join('')}
function vSemana(){
 const keys=Object.keys(R.plans);
 return `<div class="card"><h2>Rotina da semana</h2><p class="mu sm-t">Escolha qual ficha cai em cada dia. O app abre direto no treino do dia.</p>
 ${DIAS.map((d,i)=>`<div class="wk"><label for="wd${i}">${esc(d)}</label><select id="wd${i}" data-f="wday" data-d="${i}"><option value="">Descanso</option>${keys.map(k=>`<option value="${esc(k)}"${R.week[i]===k?' selected':''}>${esc(R.plans[k].n)}</option>`).join('')}</select></div>`).join('')}</div>
 ${keys.map(k=>{const p=R.plans[k];return`<details class="card ficha" data-p="${esc(k)}"${abertas.has(k)?' open':''}><summary><span class="fi-n"><b>${esc(p.n)}</b><small class="mu">${p.items.length} exercícios</small></span><span class="fi-ed">Editar ficha</span></summary><div class="fi-corpo">${abertas.has(k)?editorFicha(k):''}</div></details>`}).join('')}
 <div class="row" style="margin-top:14px"><button class="pri" data-a="add-plan">+ Nova ficha</button><span class="sp"></span><button class="gh" data-a="reset">Voltar ao modelo ABC</button></div>`;
}
/* editor da ficha: só é montado quando a ficha é aberta (são ~30 opções por exercício) */
function editorFicha(k){
 const p=R.plans[k];
 return`<div class="row" style="margin-top:10px"><label class="lab" for="pn-${esc(k)}">Nome da ficha ${esc(k)}</label><span class="sp"></span><button class="sm gh" data-a="rm-plan">Excluir ficha</button></div>
  <input id="pn-${esc(k)}" data-f="pname" value="${esc(p.n)}">
  <div class="it lab"><span>Exercício</span><span>Séries</span><span>Reps</span><span class="rs">Desc. (s)</span></div>
  ${p.items.map((i,ix)=>`<div class="it" data-ix="${ix}"><select data-f="iex" aria-label="Exercício">${exOpts(i.ex)}</select><input inputmode="numeric" data-f="isets" value="${i.sets}" aria-label="Séries"><input data-f="ireps" value="${esc(i.reps)}" aria-label="Repetições"><input class="rs" inputmode="numeric" data-f="irest" value="${i.rest}" aria-label="Descanso em segundos"><div class="ac"><button class="sm gh" data-a="up" aria-label="Subir">↑</button><button class="sm gh" data-a="down" aria-label="Descer">↓</button><button class="sm gh" data-a="rm-it">Remover</button></div></div>`).join('')}
  <button class="sm" data-a="add-it" style="margin-top:10px">+ Exercício</button>`;
}
function vLib(){
 const ql=fold(libQ).trim().split(/\s+/).filter(Boolean);
 const xs=allEx().filter(x=>!x.del),vis=x=>(libM==='Todos'||x.m===libM)&&ql.every(w=>fold(x.n+' '+x.m+' '+x.eq).includes(w));
 return `<div class="card"><label class="lab" for="libq">Buscar exercício</label><input id="libq" data-f="libq" value="${esc(libQ)}" placeholder="Ex.: supino, remada, agachamento">
 <label class="lab" for="libm" style="display:block;margin-top:10px">Músculo</label><select id="libm" data-f="libm">${['Todos'].concat(MUS).map(m=>`<option${m===libM?' selected':''}>${esc(m)}</option>`).join('')}</select></div>
 <div class="lib">${xs.map(x=>`<button data-a="info" data-e="${esc(x.id)}" data-busca="${esc(fold(x.n+' '+x.m+' '+x.eq))}" data-m="${esc(x.m)}">${miniatura(x,false)}<b>${esc(x.n)}</b><small>${esc(x.m)} · ${esc(x.eq)}${R.videos[x.id]?' · vídeo salvo':''}</small></button>`.replace('<button ',vis(x)?'<button ':'<button hidden ')).join('')}${xs.some(vis)?'':'<div class="empty">Nada com esse nome.</div>'}</div>
 <button style="margin-top:14px" data-a="new-ex">+ Criar exercício próprio</button>`;
}
/* filtra a biblioteca escondendo os cards (sem recriar as miniaturas a cada letra) */
function filtrarLib(){
 const lib=$('#app .lib');if(!lib){render();return}
 const ql=fold(libQ).trim().split(/\s+/).filter(Boolean);let n=0;
 lib.querySelectorAll('button[data-busca]').forEach(b=>{const v=(libM==='Todos'||b.dataset.m===libM)&&ql.every(w=>b.dataset.busca.includes(w));b.hidden=!v;if(v)n++});
 let vz=lib.querySelector('.empty');if(!n&&!vz)lib.insertAdjacentHTML('beforeend','<div class="empty">Nada com esse nome.</div>');else if(n&&vz)vz.remove();
}
function vProg(){
 if(!S.length)return`<div class="card empty"><h2>Sem dados ainda</h2><p>Finalize o primeiro treino e aqui aparecem seus recordes, evolução de carga e volume por músculo.</p></div>${backupCard()}`;
 const used=[...hist().keys()];
 if(!progEx||!used.includes(progEx))progEx=used[0];
 const pts=serie(progEx);
 const best=Math.max(...pts.map(p=>p.v)),bw=Math.max(...pts.map(p=>p.w)),porReps=pts.reps;
 const k7=new Date();k7.setDate(k7.getDate()-6);const kk=dkey(k7);
 const mv={};MUS.forEach(m=>mv[m]=0);S.filter(s=>s.date>=kk).forEach(s=>s.items.forEach(i=>{const m=exById(i.ex).m;if(m in mv)mv[m]+=i.sets.length}));
 const mx=Math.max(10,...Object.values(mv));
 return `<div class="card"><label class="lab" for="pex">Exercício</label><select id="pex" data-f="pex">${used.map(id=>`<option value="${esc(id)}"${id===progEx?' selected':''}>${esc(exById(id).n)}</option>`).join('')}</select>
 <div class="stats">${porReps?`<div class="st"><b>${best}</b><span>melhor série (reps)</span></div><div class="st"><b>${pts[pts.length-1].r}</b><span>reps na última sessão</span></div>`:`<div class="st"><b>${kg(best)}</b><span>1RM estimado (kg)</span></div><div class="st"><b>${kg(bw)}</b><span>maior carga (kg)</span></div>`}<div class="st"><b>${pts.length}</b><span>sessões</span></div></div>
 <svg class="ch" id="chart" role="img" aria-label="${porReps?'Evolução das repetições':'Evolução do 1RM estimado'}"></svg><div class="mu sm-t">${porReps?'Exercício de peso corporal: o gráfico mostra a melhor série em repetições.':'1RM estimado pela fórmula de Epley: carga × (1 + reps/30), contando até 15 reps. Com 1 rep, vale a própria carga.'}</div></div>
 <div class="card"><h3>Séries por músculo · últimos 7 dias</h3><p class="mu sm-t">Faixa comum para hipertrofia: 10 a 20 séries semanais por grupo.</p>${MUS.map(m=>`<div class="mb"><span>${esc(m)}</span><div><i style="width:${mv[m]/mx*100}%"></i></div><b>${mv[m]}</b></div>`).join('')}</div>
 <div class="card"><h3>Histórico</h3>${S.map(s=>`<details class="hs"><summary><b>${esc(s.name)}</b><span class="mu sm-t">${esc(fmtD(s.date))} · ${dur(s.end-s.start)} · ${kg(vol(s))} kg</span></summary>
 ${s.items.map(i=>`<div class="sm-t" style="margin-top:6px"><b>${esc(exById(i.ex).n)}</b>: ${i.sets.map(t=>esc(kg(t.w))+'×'+esc(t.r)).join(' · ')}</div>`).join('')}
 ${s.note?`<p class="mu sm-t">${esc(s.note)}</p>`:''}<button class="sm gh" data-a="del-s" data-s="${esc(s.id)}">Apagar treino</button></details>`).join('')}</div>${backupCard()}`;
 drawChart.pts=pts;
}
function drawChart(){
 const svg=$('#chart');if(!svg)return;
 const pts=serie(progEx),un=pts.reps?'reps':'kg';
 const draw=()=>{
  const W=svg.clientWidth||600,H=220,pl=40,pr=12,pt=14,pb=28;
  if(!pts.length){svg.innerHTML='';return}
  let lo=Math.min(...pts.map(p=>p.v)),hi=Math.max(...pts.map(p=>p.v));if(hi-lo<5){lo-=5;hi+=5}
  const x=i=>pts.length<2?(W)/2:pl+i*(W-pl-pr)/(pts.length-1),y=v=>pt+(hi-v)/(hi-lo)*(H-pt-pb);
  const ticks=[lo,(lo+hi)/2,hi];
  const lab=[0,pts.length-1].filter((v,i,a)=>a.indexOf(v)===i);
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=ticks.map(t=>`<line x1="${pl}" x2="${W-pr}" y1="${y(t)}" y2="${y(t)}" stroke="var(--ln)"/><text x="${pl-6}" y="${y(t)+4}" text-anchor="end" font-size="12" fill="var(--mu)">${NF.format(Math.round(t))}</text>`).join('')
  +`<polyline fill="none" stroke="var(--ac)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p,i)=>x(i)+','+y(p.v)).join(' ')}"/>`
  +pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="var(--ac)"><title>${esc(fmtD(p.d))}: ${kg(p.v)} ${un}</title></circle>`).join('')
  +lab.map(i=>`<text x="${x(i)}" y="${H-8}" font-size="12" fill="var(--mu)" text-anchor="${pts.length<2?'middle':i===0?'start':'end'}">${esc(fmtD(pts[i].d))}</text>`).join('');
 };
 drawChart.ro&&drawChart.ro.disconnect();drawChart.ro=new ResizeObserver(draw);drawChart.ro.observe(svg);
}
/* pontos do gráfico: 1RM estimado; se não houver carga (peso corporal), a melhor série em reps */
function serie(ex){
 const ix=hist().get(ex);if(ix&&ix.pts)return ix.pts;
 const ss=S.slice().reverse().map(s=>{const i=s.items.find(i=>i.ex===ex);return i&&i.sets.length?{d:s.date,v:Math.max(...i.sets.map(t=>e1(t.w,t.r))),w:Math.max(...i.sets.map(t=>t.w)),r:Math.max(...i.sets.map(t=>t.r))}:null}).filter(Boolean);
 if(ss.length&&ss.every(p=>!p.v)){ss.forEach(p=>p.v=p.r);ss.reps=true}
 if(ix)ix.pts=ss;
 return ss;
}
function info(id){
 const x=exById(id);
 modal(`<div class="row"><h2 class="sp">${esc(x.n)}</h2><button class="gh" data-a="m-x" aria-label="Fechar">Fechar</button></div>
 ${midiaModal(x)}
 <div style="margin-top:6px"><span class="tag">${esc(x.m)}</span><span class="tag">${esc(x.eq)}</span></div>
 ${x.s&&x.s.length?`<h3 style="margin-top:16px">Como fazer</h3><ol>${x.s.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:''}
 ${x.e&&x.e.length?`<h3>Erros comuns</h3><ul>${x.e.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
 ${blocoVideo(x,R.videos[x.id])}
 ${x.id.startsWith('c-')?`<button class="gh" style="margin-top:12px" data-a="del-ex" data-e="${esc(x.id)}">Excluir exercício</button>`:''}`);
}

/* ações */
function startPlan(pid){
 const p=pid&&R.plans[pid];
 active={id:'s'+Date.now(),plan:pid||null,name:p?p.n:'Treino livre',start:Date.now(),note:'',
  items:p?p.items.map(i=>({ex:i.ex,target:i.sets,reps:i.reps,rest:i.rest,sets:Array.from({length:Math.max(1,i.sets)},()=>({w:'',r:'',done:false}))})):[]};
 menuIx=-1;saveA();pick=null;render.lote=true;render();scrollTo(0,0);
}
function addExActive(id){active.items.push({ex:id,target:3,reps:'8-12',rest:90,sets:[0,1,2].map(()=>({w:'',r:'',done:false}))});saveA();render()}
function finish(){
 const items=active.items.map(i=>({ex:i.ex,sets:i.sets.filter(t=>t.done).map(t=>({w:num(t.w),r:Math.round(num(t.r))}))})).filter(i=>i.sets.length);
 if(!items.length){toast('Marque pelo menos uma série com ✓ antes de finalizar.');return}
 const s={id:active.id,date:dkey(new Date(active.start)),start:active.start,end:Date.now(),plan:active.plan,name:active.name,note:active.note||'',items};
 const prs=items.map(i=>{const b=bestFor(i.ex);const m=Math.max(...i.sets.map(t=>e1(t.w,t.r)));return b>0&&m>b?{ex:i.ex,m}:null}).filter(Boolean);
 S.unshift(s);put(s.id,s);active=null;saveA();stopRest();if(toast.u){toast.u=null;$('#toast').classList.remove('on')}render();
 const sets=items.reduce((a,i)=>a+i.sets.length,0);
 modal(`<div class="resumo"><h2>Treino concluído</h2><div class="stats"><div class="st"><b>${dur(s.end-s.start)}</b><span>duração</span></div><div class="st"><b>${sets}</b><span>séries</span></div><div class="st"><b>${kg(vol(s))}</b><span>kg de volume</span></div></div>
 ${prs.length?`<h3 style="margin-top:16px">Recordes pessoais</h3><ul>${prs.map(p=>`<li class="pr">${esc(exById(p.ex).n)}: 1RM est. ${kg(p.m)} kg</li>`).join('')}</ul>`:'<p class="mu">Sem recorde hoje. Consistência é o que bate recorde semana que vem.</p>'}
 <button class="pri" data-a="m-x" style="margin-top:8px;width:100%">Fechar</button></div>`);
}
let actx=null;
function beep(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();[0,0.25].forEach(t=>{const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(actx.destination);o.start(actx.currentTime+t);o.stop(actx.currentTime+t+.15)})}catch(e){}}
/* descanso: o fim fica salvo em active.rest para sobreviver a recarregar a página */
function startRest(sec,src){rest={end:Date.now()+sec*1000,total:sec,...src};if(active){active.rest=rest;saveA()}try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch(e){}showRest();sr('Descanso de '+mmss(sec)+' iniciado')}
function showRest(){$('#rest').classList.add('on');document.body.classList.add('resting');clearInterval(restIv);restIv=setInterval(tickRest,250);tickRest()}
function tickRest(){if(!rest)return;const left=(rest.end-Date.now())/1000;$('#rt').textContent=mmss(left);$('#rpg').style.width=Math.max(0,Math.min(100,left/rest.total*100))+'%';if(left<=0){beep();vib([200,100,200]);stopRest();toast('Descanso acabou. Próxima série!')}}
function stopRest(){rest=null;clearInterval(restIv);$('#rest').classList.remove('on');document.body.classList.remove('resting');if(active&&active.rest){delete active.rest;saveA()}}
function confete(el){
 if(RM())return;const r=el.getBoundingClientRect(),c=document.createElement('canvas'),W=innerWidth,H=innerHeight;c.className='confete';c.width=W;c.height=H;c.setAttribute('aria-hidden','true');document.body.appendChild(c);
 const g=c.getContext('2d'),cores=['#ff5a1f','#ffd23f','#ffb08f','#f3efe7'],x0=r.left+r.width/2,y0=r.top+r.height/2,t0=performance.now();
 const ps=Array.from({length:24},(_,k)=>{const a=-Math.PI/2+(Math.random()-.5)*2.2,v=4+Math.random()*5;return{x:x0,y:y0,vx:Math.cos(a)*v,vy:Math.sin(a)*v,c:cores[k%4],s:4+Math.random()*4,r:Math.random()*6}});
 const f=t=>{const k=(t-t0)/900;g.clearRect(0,0,W,H);if(k>=1){c.remove();return}g.globalAlpha=1-k*k;ps.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.35;p.r+=.2;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()});requestAnimationFrame(f)};
 requestAnimationFrame(f);
}
/* ✓ da série: completa com a série anterior de hoje, depois com a mesma série da última sessão; nunca inventa carga */
function check(ix,si,btn){
 const i=active.items[ix],t=i.sets[si],c0=cursor(),daBarra=btn&&btn.dataset.a==='check-cur';
 registrar('serie');
 if(t.done){t.done=false;t.pr=false;if(rest&&rest.ix===ix&&rest.si===si)stopRest();saveA();parcial([ix,c0&&c0.ix]);return}
 const bw=isBW(exById(i.ex)),pv=(lastFor(i.ex)||[])[si],foco=(f,msg)=>{toast(msg);const el=$('#'+f+'-'+ix+'-'+si);el&&el.focus()};
 let w=String(t.w??'').trim(),r=String(t.r??'').trim();
 if(w==='')w=autoV(i,si,'w',pv,bw);if(r==='')r=autoV(i,si,'r',pv,bw);
 if(w===''&&!bw)return foco('w','Coloque a carga (kg) dessa série.');
 const wn=w===''?0:pnum(w),rn=pnum(r);
 if(isNaN(wn))return foco('w','A carga precisa ser um número, como 62,5.');
 if(r==='')return foco('r','Coloque quantas repetições você fez.');
 if(!Number.isInteger(rn)||rn<1)return foco('r','As repetições precisam ser um número inteiro.');
 t.w=w===''?'':fmtIn(wn);t.r=String(rn);t.done=true;
 const e=e1(wn,rn),b=bestFor(i.ex),hoje=Math.max(0,...i.sets.filter((s,k)=>k!==si&&s.done).map(s=>e1(num(s.w),num(s.r))));
 t.pr=b>0&&e>b&&e>hoje;
 active.cur=ix;render.just=ix+'-'+si;
 const tudo=active.items.every(x=>x.sets.every(s=>s.done)),sec=Number.isFinite(+i.rest)&&String(i.rest).trim()!==''?+i.rest:90;
 if(tudo||sec<=0)stopRest();else startRest(sec,{ix,si});
 const c=cursor();if(c&&!daBarra)render.next=`[data-ix="${c.ix}"] [data-si="${c.si}"] [data-a=check]`;
 saveA();parcial([ix,c0&&c0.ix,c&&c.ix]);
 if(t.pr){vib([40,60,40]);const el=$(`[data-ix="${ix}"] [data-si="${si}"] .ck`);el&&confete(el);toast('Recorde! 1RM estimado de '+kg(e)+' kg')}else vib(30);
 if(c&&!tudo&&!t.pr){const row=$(`[data-ix="${c.ix}"] [data-si="${c.si}"]`);if(row){const rr=row.getBoundingClientRect(),bar=$('.bar'),top=(bar?bar.getBoundingClientRect().bottom:0)+8,fim=Math.min(innerHeight-96,...['#acao','#rest.on'].map(s=>{const e=$(s);return e?e.getBoundingClientRect().top-8:innerHeight}));
  if(rr.top<top||rr.bottom>fim)scrollBy({top:rr.top-(top+fim)/2+rr.height/2,behavior:RM()?'auto':'smooth'})}}
}
/* stepper −/+ (segurar repete) */
function step(btn){
 const row=btn.closest('[data-si]'),card=btn.closest('[data-ix]');if(!row||!card||!active)return;
 const ix=+card.dataset.ix,si=+row.dataset.si,f=btn.dataset.k,d=+btn.dataset.d,i=active.items[ix],t=i&&i.sets[si];if(!t)return;
 const el=$('#'+f+'-'+ix+'-'+si),bw=isBW(exById(i.ex));
 const passo=f==='w'?2.5:1;let v=pnum(t[f]);
 if(!isNaN(v))v+=d*passo;else{const a=pnum(autoV(i,si,f,(lastFor(i.ex)||[])[si],bw));v=!isNaN(a)?a+d*passo:f==='r'?(range(i.reps).lo||1):Math.max(0,d*passo)}
 v=Math.max(0,Math.round(v*100)/100);if(f==='r')v=Math.max(1,Math.round(v));
 t[f]=f==='w'?fmtIn(v):String(v);if(el)el.value=t[f];saveA();refreshPh(ix);registrar('stepper');
}
let stepT=null,stepHeld=false;
const stepStop=()=>{clearTimeout(stepT);stepT=null};
document.addEventListener('pointerdown',ev=>{const b=ev.target.closest('[data-a=step]');stepHeld=false;stepStop();if(!b||ev.button>0)return;let n=0;const rep=()=>{stepHeld=true;step(b);n++;stepT=setTimeout(rep,n>8?60:120)};stepT=setTimeout(rep,450)});
['pointerup','pointercancel','pointerleave'].forEach(e=>document.addEventListener(e,stepStop,true));
document.addEventListener('contextmenu',ev=>{if(ev.target.closest('[data-a=step]'))ev.preventDefault()});

document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-a]');
 if(!b){if(ev.target.id==='modal')closeM();return}
 const a=b.dataset.a,card=b.closest('[data-ix]'),ix=card?+card.dataset.ix:-1,tr=b.closest('[data-si]'),pc=b.closest('[data-p]');
 const pk=pc&&pc.dataset.p;
 switch(a){
 case'm-x':closeM();break;
 case'ask-ok':closeM();ask.fn&&ask.fn();break;
 case'trocar':registrar('trocar');trocar();break;
 case'pick':pick=b.dataset.p;closeM();render();break;
 case'start':registrar('comecar');G.metamorfose(()=>startPlan(b.dataset.p));break;
 case'start-free':closeM();startPlan(null);break;
 case'info':registrar('modal');G.abrir(b,()=>info(b.dataset.e));break;
 case'check':check(ix,+tr.dataset.si,b);break;
 case'check-cur':{const c=cursor();if(c)check(c.ix,c.si,b);break}
 case'menu':{registrar('menu');const ant=menuIx;menuIx=menuIx===ix?-1:ix;parcial([ant,ix]);break}
 case'step':if(stepHeld)stepHeld=false;else step(b);break;
 case'undo':{const u=toast.u;toast.u=null;clearTimeout(toast.t);$('#toast').classList.remove('on');u&&u();break}
 case'add-set':{const c0=cursor(),i=active.items[ix],l=i.sets[i.sets.length-1];i.sets.push({w:l?l.w:'',r:'',done:false});saveA();parcial([ix,c0&&c0.ix]);break}
 case'rm-set':{const c0=cursor(),i=active.items[ix];if(i.sets.length>1){const t=i.sets.pop(),n=i.sets.length;if(rest&&rest.ix===ix&&rest.si===n)stopRest();saveA();parcial([ix,c0&&c0.ix,(cursor()||{}).ix]);
  toast(`Série ${n+1} removida${t.done?' (estava feita)':''}`,()=>{if(active&&active.items.includes(i)){const c1=cursor();i.sets.splice(n,0,t);saveA();parcial([active.items.indexOf(i),c1&&c1.ix])}})}break}
 case'rm-ex':{const it0=active.items.splice(ix,1)[0];menuIx=-1;if(rest&&rest.ix===ix)stopRest();saveA();render();
  toast('Exercício tirado do treino',()=>{if(active&&!active.items.includes(it0)){active.items.splice(Math.min(ix,active.items.length),0,it0);saveA();render()}});break}
 case'rm-si':{const i=active.items[ix],si=+tr.dataset.si;if(!i||!i.sets[si])break;if(i.sets.length<2){toast('Fica pelo menos 1 série. Pra tirar o exercício, use "Tirar exercício".');break}
  const c0=cursor(),t=i.sets.splice(si,1)[0];if(rest&&rest.ix===ix&&rest.si===si)stopRest();saveA();parcial([ix,c0&&c0.ix,(cursor()||{}).ix]);
  toast(`Série ${si+1} apagada${t.done?' (estava feita)':''}`,()=>{if(active&&active.items.includes(i)){const c1=cursor();i.sets.splice(Math.min(si,i.sets.length),0,t);saveA();parcial([active.items.indexOf(i),c1&&c1.ix])}});break}
 case'add-ex':addExActive($('#addex').value);break;
 case'cancel':ask('Descartar o treino em andamento? Nada será salvo.','Descartar',()=>G.metamorfose(()=>{active=null;saveA();stopRest();render()}));break;
 case'finish':registrar('finalizar');finish();break;
 case'rest-15':if(rest){rest.end-=15000;rest.total=Math.max(1,rest.total-15);saveA();tickRest()}break;
 case'rest+15':if(rest){rest.end+=15000;rest.total+=15;saveA();tickRest()}break;
 case'rest-x':stopRest();break;
 case'save-v':salvarVideo(b.dataset.e);break;
 case'new-ex':modal(`<h2>Novo exercício</h2><label class="lab" for="nn">Nome</label><input id="nn" placeholder="Ex.: Pulldown com corda"><label class="lab" for="nm" style="display:block;margin-top:10px">Músculo</label><select id="nm">${MUS.map(m=>`<option>${esc(m)}</option>`).join('')}</select><label class="lab" for="nq" style="display:block;margin-top:10px">Equipamento</label><input id="nq" placeholder="Polia, halteres, máquina…"><label class="lab" for="ns" style="display:block;margin-top:10px">Passo a passo (um por linha)</label><textarea id="ns"></textarea><div class="row" style="margin-top:14px;justify-content:flex-end"><button data-a="m-x">Cancelar</button><button class="pri" data-a="save-ex">Criar</button></div>`);break;
 case'save-ex':{const n=$('#nn').value.trim();if(!n){toast('Dá um nome pro exercício');break}R.custom=R.custom||[];R.custom.push({id:'c-'+Date.now(),n,m:$('#nm').value,eq:$('#nq').value.trim()||'—',s:$('#ns').value.split('\n').map(s=>s.trim()).filter(Boolean),e:[]});saveR();closeM();render();toast('Exercício criado');break}
 case'del-ex':{const id=b.dataset.e,em=Object.keys(R.plans).filter(k=>R.plans[k].items.some(i=>i.ex===id));
  ask(`Excluir este exercício?${em.length?' Ele sai também da ficha '+em.join(', ')+'.':''} O histórico continua.`,'Excluir',()=>{const x=(R.custom||[]).find(x=>x.id===id);if(x)x.del=true;em.forEach(k=>R.plans[k].items=R.plans[k].items.filter(i=>i.ex!==id));delete R.videos[id];saveR();render()});break}
 case'add-it':R.plans[pk].items.push(it('supino',3,'8-12',90));saveR();render();break;
 case'rm-it':{const its=R.plans[pk].items,x=its.splice(ix,1)[0];saveR();render();toast('Exercício removido da ficha',()=>{if(R.plans[pk]===undefined)return;R.plans[pk].items.splice(Math.min(ix,R.plans[pk].items.length),0,x);saveR();render()});break}
 case'up':case'down':{const its=R.plans[pk].items,j=a==='up'?ix-1:ix+1;if(j>=0&&j<its.length){[its[ix],its[j]]=[its[j],its[ix]];saveR();render.next=`[data-p="${CSS.escape(pk)}"] [data-ix="${j}"] [data-a=${a}]`;render()}break}
 case'add-plan':{const k='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c=>!R.plans[c])||('F'+Date.now());R.plans[k]={n:'Treino '+k,items:[]};abertas.add(k);saveR();render();break}
 case'rm-plan':ask('Excluir a ficha '+pk+'? Os treinos já registrados continuam no histórico.','Excluir',()=>{delete R.plans[pk];R.week=R.week.map(x=>x===pk?null:x);saveR();render()});break;
 case'reset':ask('Trocar suas fichas pelo modelo ABC? Vídeos e exercícios próprios ficam.','Trocar',()=>{const d=JSON.parse(JSON.stringify(DEF));R.plans=d.plans;R.week=d.week;saveR();render()});break;
 case'del-s':{const id=b.dataset.s;ask('Apagar este treino do histórico?','Apagar',()=>{S=S.filter(s=>s.id!==id);drop(id);render()});break}
 }
});
document.addEventListener('input',ev=>{
 const el=ev.target,f=el.dataset.f;if(!f)return;
 const card=el.closest('[data-ix]'),ix=card?+card.dataset.ix:-1,pc=el.closest('[data-p]'),pk=pc&&pc.dataset.p;
 if(f==='w'||f==='r'){const si=+el.closest('[data-si]').dataset.si;active.items[ix].sets[si][f]=el.value;saveA();refreshPh(ix)}
 else if(f==='note'){active.note=el.value;saveA()}
 else if(f==='libq'){libQ=el.value;filtrarLib()}
 else if(f==='pname'){R.plans[pk].n=el.value;clearTimeout(saveR.t);saveR.t=setTimeout(saveR,600)}
 else if(f==='isets'||f==='irest'){if(isNaN(pnum(el.value)))return;const v=Math.max(f==='isets'?1:0,Math.round(num(el.value)));R.plans[pk].items[ix][f==='isets'?'sets':'rest']=v;clearTimeout(saveR.t);saveR.t=setTimeout(saveR,600)}
 else if(f==='ireps'){R.plans[pk].items[ix].reps=el.value.trim();clearTimeout(saveR.t);saveR.t=setTimeout(saveR,600)}
});
document.addEventListener('change',ev=>{
 const el=ev.target,f=el.dataset.f;if(!f)return;
 const card=el.closest('[data-ix]'),ix=card?+card.dataset.ix:-1,pc=el.closest('[data-p]'),pk=pc&&pc.dataset.p;
 if(f==='wday'){R.week[+el.dataset.d]=el.value||null;saveR()}
 else if(f==='iex'){R.plans[pk].items[ix].ex=el.value;saveR()}
 else if(f==='pex'){progEx=el.value;render()}
 else if(f==='libm'){libM=el.value;filtrarLib()}
 else if(f==='pname'&&!el.value.trim()){R.plans[pk].n=el.value='Treino '+pk;saveR()}
 else if((f==='isets'||f==='irest')&&isNaN(pnum(el.value)))el.value=R.plans[pk].items[ix][f==='isets'?'sets':'rest'];
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeM();
 if(e.key==='Tab'&&$('#modal').classList.contains('on')){
  const fs=[...$('#mbx').querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!fs.length)return;
  const i=fs.indexOf(document.activeElement);
  if(e.shiftKey&&i<=0){e.preventDefault();fs[fs.length-1].focus()}else if(!e.shiftKey&&(i===-1||i===fs.length-1)){e.preventDefault();fs[0].focus()}
 }
});
const flush=()=>{gravar();if(saveR.t){clearTimeout(saveR.t);saveR.t=null;saveR()}};
addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else tickRest()});

const retomar=()=>{if(!rest&&active&&active.rest){if(active.rest.end>Date.now()){rest=active.rest;showRest()}else{delete active.rest;saveA()}}};
const ABAS=['hoje','semana','exercicios','progresso'];
/* troca de aba: a transição encurta com o uso e some de vez na aba de todo dia (js/uso.js) */
const route=()=>{retomar();const h=location.hash.slice(1),v0=view;view=ABAS.includes(h)?h:'hoje';render();const a=$('#app');
 if(v0!==view){registrar('aba');registrar('aba-'+view);a.classList.remove('tr');if(nivelMovimento('aba')!=='nenhum'){void a.offsetWidth;a.classList.add('tr')}}};
addEventListener('hashchange',route);
/* abertura: treino em andamento abre nele, direto e sem transição; sem endereço, abre a aba mais usada */
const abrir=()=>{const h=location.hash.slice(1);
 view=active?'hoje':ABAS.includes(h)?h:abaPreferida(ABAS.slice(1));
 if(h!==view)history.replaceState(history.state,'','#'+view);
 retomar();render()};
document.addEventListener('toggle',e=>{const d=e.target;if(!d.matches||!d.matches('details.ficha'))return;const k=d.dataset.p,c=d.querySelector('.fi-corpo');if(d.open){abertas.add(k);if(c&&!c.firstChild&&R.plans[k])c.innerHTML=editorFicha(k)}else abertas.delete(k)},true);

function setSync(t){$('#sync').textContent=t}
async function cloud(){
 try{
  const c=window.claude;if(!c||!c.use)return;
  const[d,u]=await Promise.all([c.use('db'),c.use('user')]);if(!d||!u)return;
  const uid=await u.id();if(!uid)return;
  base='data/users/'+uid;
  const snap=await Promise.race([d.collection(base).get(),new Promise((_,j)=>setTimeout(()=>j(new Error('tempo esgotado')),10000))]);
  DB=d;mode='db';
  let r=null;const ss=[];
  for(const x of snap.docs){const v=x.data();if(x.id==='routine')r=v;else if(v&&Array.isArray(v.items))ss.push(JSON.parse(JSON.stringify(v)))}
  const fresh=snap.metadata&&snap.metadata.fromCache===false;
  if(!snap.docs.length&&fresh){
   const loc=lsGet(LS);
   if(loc&&(loc.S&&loc.S.length||loc.R)){if(loc.R)saveR();(loc.S||[]).forEach(s=>put(s.id,s))}
  }else{
   if(r){const v=JSON.parse(JSON.stringify(r));R={plans:v.plans||{},week:v.week||DEF.week,videos:v.videos||{},custom:v.custom||[]}}
   S=ss.sort((a,b)=>b.start-a.start);cache();
  }
  setSync('Salvo na sua conta');
  if(!(view==='hoje'&&active))render();
 }catch(e){setSync('Salvando neste aparelho')}
}
function start(data){
 const loc=lsGet(LS);if(loc){if(loc.R)R=Object.assign({videos:{},custom:[]},loc.R);if(Array.isArray(loc.S))S=loc.S}
 active=(data&&data.active)||lsGet(LSA);telaLigada(!!active);
 window.claude?.hot?.snapshot?.(()=>({active}));
 ligarMidia({R:()=>R,saveR,render,toast,info,exById});
 ligarPwa({modal,fechar:closeM,aviso:t=>toast(t)});
 ligarGestos({fechar:closeM});
 ligarUso();abrir();cloud();
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
}
