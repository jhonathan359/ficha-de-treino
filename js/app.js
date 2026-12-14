import {MUS,DIAS,LIB,it,DEF} from './dados.js';
import {telaLigada,backupCard} from './pwa.js';
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

let R=JSON.parse(JSON.stringify(DEF)),S=[],active=null,view='hoje',libQ='',libM='Todos',progEx=null,pick=null;
let mode='local',DB=null,base='',rest=null,restIv=null,clockIv=null;

const LS='ficha.v1',LSA='ficha.ativo';
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const cache=()=>lsSet(LS,{R,S});
const q={};
const put=(id,obj)=>{cache();if(mode!=='db')return;const v=JSON.parse(JSON.stringify(obj));q[id]=(q[id]||Promise.resolve()).then(()=>DB.doc(base+'/'+id).set(v)).catch(e=>toast('Não consegui salvar na nuvem: '+(e&&e.message||e)))};
const drop=id=>{cache();if(mode!=='db')return;q[id]=(q[id]||Promise.resolve()).then(()=>DB.doc(base+'/'+id).delete()).catch(()=>{})};
const saveR=()=>put('routine',R);
const saveA=()=>{lsSet(LSA,active);telaLigada(!!active)};

const allEx=()=>LIB.concat(R.custom||[]);
const exById=id=>allEx().find(e=>e.id===id)||{id,n:id,m:'—',eq:'',s:[],e:[]};
const pad=n=>String(n).padStart(2,'0');
const dkey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pdate=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const fmtD=k=>pdate(k).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'});
const num=v=>{const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:0};
const e1=(w,r)=>w>0&&r>0?w*(1+Math.min(r,15)/30):0;
const kg=n=>(Math.round(n*10)/10).toLocaleString('pt-BR');
const mmss=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+pad(s%60)};
const range=r=>{const p=String(r).split('-').map(num);return{lo:p[0]||0,hi:p[1]||p[0]||0}};
const vidUrl=x=>{const u=R.videos[x.id]||x.v;return u&&/^https:\/\//.test(u)?u:'https://www.youtube.com/results?search_query='+encodeURIComponent(x.n+' execução correta')};

function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),2600)}
function modal(html){$('#mbx').innerHTML=html;$('#modal').classList.add('on');const f=$('#mbx').querySelector('button,input');f&&f.focus()}
function closeM(){$('#modal').classList.remove('on')}
function ask(msg,yes,fn){ask.fn=fn;modal(`<h3>${esc(msg)}</h3><div class="row" style="margin-top:16px;justify-content:flex-end"><button data-a="m-x">Cancelar</button><button class="pri" data-a="ask-ok">${esc(yes)}</button></div>`)}

/* histórico */
function lastFor(ex,skip){for(const s of S){if(skip&&s.id===skip)continue;const i=s.items.find(i=>i.ex===ex);if(i&&i.sets.length)return i.sets}return null}
function bestFor(ex){let b=0;for(const s of S)for(const i of s.items)if(i.ex===ex)for(const t of i.sets)b=Math.max(b,e1(t.w,t.r));return b}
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
function render(){
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===view));
 clearInterval(clockIv);
 const app=$('#app');
 app.innerHTML=view==='semana'?vSemana():view==='exercicios'?vLib():view==='progresso'?vProg():(active?vAtivo():vHoje());
 if(view==='progresso')drawChart();
 if(view==='hoje'&&active){const tick=()=>{const c=$('#clk');c&&(c.textContent=mmss((Date.now()-active.start)/1000))};tick();clockIv=setInterval(tick,1000)}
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
 const hero=p?`<div class="hero"><div class="mu">${esc(DIAS[dow])}${pick?' · trocado':''} · ${p.items.length} exercícios</div><h2>${esc(p.n)}</h2><ol>${p.items.map(i=>`<li>${esc(exById(i.ex).n)} <span class="mu">${i.sets}×${esc(i.reps)}</span></li>`).join('')}</ol><button class="pri" data-a="start" data-p="${esc(pid)}">Começar treino</button></div>`
  :`<div class="hero"><div class="mu">${esc(DIAS[dow])}</div><h2>Dia de descanso</h2><p>Recuperar também é treino. Se quiser treinar mesmo assim, escolha uma ficha abaixo.</p></div>`;
 const recent=S.slice(0,3);
 return `${vWeekStrip()}${hero}
 <div class="card"><div class="lab">Trocar o treino de hoje</div><div class="chips">${Object.entries(R.plans).map(([k,v])=>`<button data-a="pick" data-p="${esc(k)}" class="${k===pid?'on':''}">${esc(k)} · ${esc(v.n.split('·').pop().trim())}</button>`).join('')}<button data-a="start-free">Treino livre</button></div></div>
 <div class="stats"><div class="st"><b>${wd.length}/${planned}</b><span>treinos na semana</span></div><div class="st"><b>${streak()}</b><span>semanas seguidas</span></div><div class="st"><b>${kg(wd.reduce((a,s)=>a+vol(s),0)/1000)} t</b><span>volume na semana</span></div></div>
 <div class="card"><h3>Últimos treinos</h3>${recent.length?recent.map(s=>`<div class="hs row"><b>${esc(s.name)}</b><span class="sp"></span><span class="mu sm-t">${esc(fmtD(s.date))} · ${mmss((s.end-s.start)/1000)} min</span></div>`).join(''):'<div class="empty">Nenhum treino registrado ainda. O primeiro é o mais difícil — bora.</div>'}</div>`;
}
function vAtivo(){
 const a=active;
 return `<div class="bar"><div><div class="lab">${esc(a.name)}</div><span class="clock" id="clk">0:00</span></div><span class="sp"></span><button class="gh" data-a="cancel">Descartar</button><button class="pri" data-a="finish">Finalizar</button></div>
 ${a.items.map((i,ix)=>{const x=exById(i.ex);const prev=lastFor(i.ex)||[];return`<div class="card ex" data-ix="${ix}">
  <div class="row"><h3><button data-a="info" data-e="${esc(i.ex)}">${esc(x.n)}</button></h3><span class="sp"></span><a class="sm-t" href="${esc(vidUrl(x))}" target="_blank" rel="noopener">Vídeo</a></div>
  <div class="mu sm-t">${esc(x.m)} · meta ${i.target}×${esc(i.reps)} · descanso ${i.rest}s</div>
  <div class="sug">${esc(suggest(i.ex,i.reps))}</div>
  <table class="sets"><thead><tr><th>#</th><th>Anterior</th><th>kg</th><th>reps</th><th></th></tr></thead><tbody>
  ${i.sets.map((t,si)=>{const pv=prev[si];return`<tr class="${t.done?'ok':''}" data-si="${si}"><td>${si+1}</td><td class="pv">${pv?kg(pv.w)+' × '+pv.r:'—'}</td><td><input id="w-${ix}-${si}" inputmode="decimal" data-f="w" value="${esc(t.w)}" placeholder="${pv?esc(kg(pv.w)):'kg'}" aria-label="Carga série ${si+1}"></td><td><input id="r-${ix}-${si}" inputmode="numeric" data-f="r" value="${esc(t.r)}" placeholder="${pv?esc(pv.r):esc(range(i.reps).hi||'')}" aria-label="Repetições série ${si+1}"></td><td><button class="ck" data-a="check" aria-label="Concluir série">✓</button></td></tr>`}).join('')}
  </tbody></table>
  <div class="row" style="margin-top:8px"><button class="sm" data-a="add-set">+ Série</button><button class="sm gh" data-a="rm-set">− Série</button><span class="sp"></span><button class="sm gh" data-a="rm-ex">Tirar exercício</button></div></div>`}).join('')}
 <div class="card"><label class="lab" for="addex">Adicionar exercício</label><div class="row"><select id="addex" class="sp">${exOpts('')}</select><button data-a="add-ex">Adicionar</button></div>
 <label class="lab" for="note" style="display:block;margin-top:12px">Anotações do treino</label><textarea id="note" data-f="note" placeholder="Como foi? Dor, energia, ajuste de banco…">${esc(a.note||'')}</textarea></div>`;
}
function exOpts(sel){return MUS.map(m=>{const xs=allEx().filter(x=>x.m===m);return xs.length?`<optgroup label="${esc(m)}">${xs.map(x=>`<option value="${esc(x.id)}"${x.id===sel?' selected':''}>${esc(x.n)}</option>`).join('')}</optgroup>`:''}).join('')}
function vSemana(){
 const keys=Object.keys(R.plans);
 return `<div class="card"><h2>Rotina da semana</h2><p class="mu sm-t">Escolha qual ficha cai em cada dia. O app abre direto no treino do dia.</p>
 ${DIAS.map((d,i)=>`<div class="wk"><label for="wd${i}">${esc(d)}</label><select id="wd${i}" data-f="wday" data-d="${i}"><option value="">Descanso</option>${keys.map(k=>`<option value="${esc(k)}"${R.week[i]===k?' selected':''}>${esc(R.plans[k].n)}</option>`).join('')}</select></div>`).join('')}</div>
 ${keys.map(k=>{const p=R.plans[k];return`<div class="card" data-p="${esc(k)}"><div class="row"><label class="lab" for="pn-${esc(k)}">Ficha ${esc(k)}</label><span class="sp"></span><button class="sm gh" data-a="rm-plan">Excluir ficha</button></div>
  <input id="pn-${esc(k)}" data-f="pname" value="${esc(p.n)}">
  <div class="it lab"><span>Exercício</span><span>Séries</span><span>Reps</span><span class="rs">Desc. (s)</span></div>
  ${p.items.map((i,ix)=>`<div class="it" data-ix="${ix}"><select data-f="iex" aria-label="Exercício">${exOpts(i.ex)}</select><input inputmode="numeric" data-f="isets" value="${i.sets}" aria-label="Séries"><input data-f="ireps" value="${esc(i.reps)}" aria-label="Repetições"><input class="rs" inputmode="numeric" data-f="irest" value="${i.rest}" aria-label="Descanso em segundos"><div class="ac"><button class="sm gh" data-a="up" aria-label="Subir">↑</button><button class="sm gh" data-a="down" aria-label="Descer">↓</button><button class="sm gh" data-a="rm-it">Remover</button></div></div>`).join('')}
  <button class="sm" data-a="add-it" style="margin-top:10px">+ Exercício</button></div>`}).join('')}
 <div class="row" style="margin-top:14px"><button class="pri" data-a="add-plan">+ Nova ficha</button><span class="sp"></span><button class="gh" data-a="reset">Voltar ao modelo ABC</button></div>`;
}
function vLib(){
 const ql=libQ.toLowerCase();
 const xs=allEx().filter(x=>(libM==='Todos'||x.m===libM)&&(!ql||x.n.toLowerCase().includes(ql)));
 return `<div class="card"><label class="lab" for="libq">Buscar exercício</label><input id="libq" data-f="libq" value="${esc(libQ)}" placeholder="Ex.: supino, remada, agachamento">
 <div class="chips" style="margin-top:10px">${['Todos'].concat(MUS).map(m=>`<button data-a="libm" data-m="${esc(m)}" class="${m===libM?'on':''}">${esc(m)}</button>`).join('')}</div></div>
 <div class="lib">${xs.map(x=>`<button data-a="info" data-e="${esc(x.id)}"><b>${esc(x.n)}</b><small>${esc(x.m)} · ${esc(x.eq)}${R.videos[x.id]?' · vídeo salvo':''}</small></button>`).join('')||'<div class="empty">Nada com esse nome.</div>'}</div>
 <button style="margin-top:14px" data-a="new-ex">+ Criar exercício próprio</button>`;
}
function vProg(){
 if(!S.length)return`<div class="card empty"><h2>Sem dados ainda</h2><p>Finalize o primeiro treino e aqui aparecem seus recordes, evolução de carga e volume por músculo.</p></div>${backupCard()}`;
 const used=[...new Set(S.flatMap(s=>s.items.map(i=>i.ex)))];
 if(!progEx||!used.includes(progEx))progEx=used[0];
 const pts=S.slice().reverse().map(s=>{const i=s.items.find(i=>i.ex===progEx);return i?{d:s.date,v:Math.max(...i.sets.map(t=>e1(t.w,t.r))),w:Math.max(...i.sets.map(t=>t.w))}:null}).filter(Boolean);
 const best=Math.max(...pts.map(p=>p.v)),bw=Math.max(...pts.map(p=>p.w));
 const k7=new Date();k7.setDate(k7.getDate()-6);const kk=dkey(k7);
 const mv={};MUS.forEach(m=>mv[m]=0);S.filter(s=>s.date>=kk).forEach(s=>s.items.forEach(i=>{const m=exById(i.ex).m;if(m in mv)mv[m]+=i.sets.length}));
 const mx=Math.max(10,...Object.values(mv));
 return `<div class="card"><label class="lab" for="pex">Exercício</label><select id="pex" data-f="pex">${used.map(id=>`<option value="${esc(id)}"${id===progEx?' selected':''}>${esc(exById(id).n)}</option>`).join('')}</select>
 <div class="stats"><div class="st"><b>${kg(best)}</b><span>1RM estimado (kg)</span></div><div class="st"><b>${kg(bw)}</b><span>maior carga (kg)</span></div><div class="st"><b>${pts.length}</b><span>sessões</span></div></div>
 <svg class="ch" id="chart" role="img" aria-label="Evolução do 1RM estimado"></svg><div class="mu sm-t">1RM estimado pela fórmula de Epley: carga × (1 + reps/30).</div></div>
 <div class="card"><h3>Séries por músculo · últimos 7 dias</h3><p class="mu sm-t">Faixa comum para hipertrofia: 10 a 20 séries semanais por grupo.</p>${MUS.map(m=>`<div class="mb"><span>${esc(m)}</span><div><i style="width:${mv[m]/mx*100}%"></i></div><b>${mv[m]}</b></div>`).join('')}</div>
 <div class="card"><h3>Histórico</h3>${S.map(s=>`<details class="hs"><summary><b>${esc(s.name)}</b><span class="mu sm-t">${esc(fmtD(s.date))} · ${mmss((s.end-s.start)/1000)} min · ${kg(vol(s))} kg</span></summary>
 ${s.items.map(i=>`<div class="sm-t" style="margin-top:6px"><b>${esc(exById(i.ex).n)}</b>: ${i.sets.map(t=>esc(kg(t.w))+'×'+esc(t.r)).join(' · ')}</div>`).join('')}
 ${s.note?`<p class="mu sm-t">${esc(s.note)}</p>`:''}<button class="sm gh" data-a="del-s" data-s="${esc(s.id)}">Apagar treino</button></details>`).join('')}</div>${backupCard()}`;
 drawChart.pts=pts;
}
function drawChart(){
 const svg=$('#chart');if(!svg)return;
 const used=[...new Set(S.flatMap(s=>s.items.map(i=>i.ex)))];
 const pts=S.slice().reverse().map(s=>{const i=s.items.find(i=>i.ex===progEx);return i?{d:s.date,v:Math.max(...i.sets.map(t=>e1(t.w,t.r)))}:null}).filter(Boolean);
 const draw=()=>{
  const W=svg.clientWidth||600,H=220,pl=40,pr=12,pt=14,pb=28;
  if(!pts.length){svg.innerHTML='';return}
  let lo=Math.min(...pts.map(p=>p.v)),hi=Math.max(...pts.map(p=>p.v));if(hi-lo<5){lo-=5;hi+=5}
  const x=i=>pts.length<2?(W)/2:pl+i*(W-pl-pr)/(pts.length-1),y=v=>pt+(hi-v)/(hi-lo)*(H-pt-pb);
  const ticks=[lo,(lo+hi)/2,hi];
  const lab=[0,pts.length-1].filter((v,i,a)=>a.indexOf(v)===i);
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=ticks.map(t=>`<line x1="${pl}" x2="${W-pr}" y1="${y(t)}" y2="${y(t)}" stroke="var(--ln)"/><text x="${pl-6}" y="${y(t)+4}" text-anchor="end" font-size="12" fill="var(--mu)">${Math.round(t)}</text>`).join('')
  +`<polyline fill="none" stroke="var(--ac)" stroke-width="3" stroke-linejoin="round" points="${pts.map((p,i)=>x(i)+','+y(p.v)).join(' ')}"/>`
  +pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.v)}" r="4" fill="var(--ac)"><title>${esc(fmtD(p.d))}: ${kg(p.v)} kg</title></circle>`).join('')
  +lab.map(i=>`<text x="${x(i)}" y="${H-8}" font-size="12" fill="var(--mu)" text-anchor="${pts.length<2?'middle':i===0?'start':'end'}">${esc(fmtD(pts[i].d))}</text>`).join('');
 };
 drawChart.ro&&drawChart.ro.disconnect();drawChart.ro=new ResizeObserver(draw);drawChart.ro.observe(svg);
}
function info(id){
 const x=exById(id);
 modal(`<div class="row"><h2 class="sp">${esc(x.n)}</h2><button class="gh" data-a="m-x" aria-label="Fechar">Fechar</button></div>
 <div style="margin-top:6px"><span class="tag">${esc(x.m)}</span><span class="tag">${esc(x.eq)}</span></div>
 ${x.s&&x.s.length?`<h3 style="margin-top:16px">Como fazer</h3><ol>${x.s.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>`:''}
 ${x.e&&x.e.length?`<h3>Erros comuns</h3><ul>${x.e.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
 <p><a href="${esc(vidUrl(x))}" target="_blank" rel="noopener">${R.videos[x.id]?'Abrir seu vídeo salvo':'Ver vídeos de execução no YouTube'}</a></p>
 <label class="lab" for="vurl">Link do vídeo que você prefere (do seu professor, por exemplo)</label>
 <div class="row"><input id="vurl" class="sp" value="${esc(R.videos[x.id]||'')}" placeholder="https://…"><button data-a="save-v" data-e="${esc(x.id)}">Salvar</button></div>
 ${x.id.startsWith('c-')?`<button class="gh" style="margin-top:12px" data-a="del-ex" data-e="${esc(x.id)}">Excluir exercício</button>`:''}`);
}

/* ações */
function startPlan(pid){
 const p=pid&&R.plans[pid];
 active={id:'s'+Date.now(),plan:pid||null,name:p?p.n:'Treino livre',start:Date.now(),note:'',
  items:p?p.items.map(i=>({ex:i.ex,target:i.sets,reps:i.reps,rest:i.rest,sets:Array.from({length:Math.max(1,i.sets)},()=>({w:'',r:'',done:false}))})):[]};
 saveA();pick=null;render();scrollTo(0,0);
}
function addExActive(id){active.items.push({ex:id,target:3,reps:'8-12',rest:90,sets:[0,1,2].map(()=>({w:'',r:'',done:false}))});saveA();render()}
function finish(){
 const items=active.items.map(i=>({ex:i.ex,sets:i.sets.filter(t=>t.done).map(t=>({w:num(t.w),r:Math.round(num(t.r))}))})).filter(i=>i.sets.length);
 if(!items.length){toast('Marque pelo menos uma série com ✓ antes de finalizar.');return}
 const s={id:active.id,date:dkey(new Date(active.start)),start:active.start,end:Date.now(),plan:active.plan,name:active.name,note:active.note||'',items};
 const prs=items.map(i=>{const b=bestFor(i.ex);const m=Math.max(...i.sets.map(t=>e1(t.w,t.r)));return b>0&&m>b?{ex:i.ex,m}:null}).filter(Boolean);
 S.unshift(s);put(s.id,s);active=null;saveA();stopRest();render();
 const sets=items.reduce((a,i)=>a+i.sets.length,0);
 modal(`<h2>Treino concluído</h2><div class="stats"><div class="st"><b>${mmss((s.end-s.start)/1000)}</b><span>duração</span></div><div class="st"><b>${sets}</b><span>séries</span></div><div class="st"><b>${kg(vol(s))}</b><span>kg de volume</span></div></div>
 ${prs.length?`<h3 style="margin-top:16px">Recordes pessoais</h3><ul>${prs.map(p=>`<li class="pr">${esc(exById(p.ex).n)}: 1RM est. ${kg(p.m)} kg</li>`).join('')}</ul>`:'<p class="mu">Sem recorde hoje. Consistência é o que bate recorde semana que vem.</p>'}
 <button class="pri" data-a="m-x" style="margin-top:8px;width:100%">Fechar</button>`);
}
let actx=null;
function beep(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();[0,0.25].forEach(t=>{const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g).connect(actx.destination);o.start(actx.currentTime+t);o.stop(actx.currentTime+t+.15)})}catch(e){}}
function startRest(sec){rest={end:Date.now()+sec*1000,total:sec};try{actx=actx||new (window.AudioContext||window.webkitAudioContext)()}catch(e){}$('#rest').classList.add('on');clearInterval(restIv);restIv=setInterval(tickRest,250);tickRest()}
function tickRest(){if(!rest)return;const left=(rest.end-Date.now())/1000;$('#rt').textContent=mmss(left);$('#rpg').style.width=Math.max(0,Math.min(100,left/rest.total*100))+'%';if(left<=0){beep();stopRest();toast('Descanso acabou. Próxima série!')}}
function stopRest(){rest=null;clearInterval(restIv);$('#rest').classList.remove('on')}

document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-a]');
 if(!b){if(ev.target.id==='modal')closeM();return}
 const a=b.dataset.a,card=b.closest('[data-ix]'),ix=card?+card.dataset.ix:-1,tr=b.closest('tr[data-si]'),pc=b.closest('[data-p]');
 const pk=pc&&pc.dataset.p;
 switch(a){
 case'm-x':closeM();break;
 case'ask-ok':closeM();ask.fn&&ask.fn();break;
 case'pick':pick=b.dataset.p;render();break;
 case'start':startPlan(b.dataset.p);break;
 case'start-free':startPlan(null);break;
 case'info':info(b.dataset.e);break;
 case'check':{const si=+tr.dataset.si,i=active.items[ix],t=i.sets[si];const wi=tr.querySelector('[data-f=w]'),ri=tr.querySelector('[data-f=r]');
  if(!t.done){if(t.w===''&&wi.placeholder!=='kg'){t.w=wi.placeholder.replace(/\./g,'').replace(',','.');wi.value=t.w}if(t.r===''&&ri.placeholder){t.r=ri.placeholder;ri.value=t.r}
   if(t.r===''){toast('Coloque quantas repetições você fez.');ri.focus();break}t.done=true;startRest(i.rest||90)}else t.done=false;
  tr.classList.toggle('ok',t.done);saveA();break}
 case'add-set':{const i=active.items[ix],l=i.sets[i.sets.length-1];i.sets.push({w:l?l.w:'',r:'',done:false});saveA();render();break}
 case'rm-set':{const i=active.items[ix];if(i.sets.length>1){i.sets.pop();saveA();render()}break}
 case'rm-ex':ask('Tirar este exercício do treino de hoje?','Tirar',()=>{active.items.splice(ix,1);saveA();render()});break;
 case'add-ex':addExActive($('#addex').value);break;
 case'cancel':ask('Descartar o treino em andamento? Nada será salvo.','Descartar',()=>{active=null;saveA();stopRest();render()});break;
 case'finish':finish();break;
 case'rest-15':if(rest){rest.end-=15000;rest.total=Math.max(1,rest.total-15);tickRest()}break;
 case'rest+15':if(rest){rest.end+=15000;rest.total+=15;tickRest()}break;
 case'rest-x':stopRest();break;
 case'libm':libM=b.dataset.m;render();break;
 case'save-v':{const u=$('#vurl').value.trim();if(u&&!/^https:\/\//.test(u)){toast('O link precisa começar com https://');break}if(u)R.videos[b.dataset.e]=u;else delete R.videos[b.dataset.e];saveR();closeM();toast('Vídeo salvo');render();break}
 case'new-ex':modal(`<h2>Novo exercício</h2><label class="lab" for="nn">Nome</label><input id="nn" placeholder="Ex.: Pulldown com corda"><label class="lab" for="nm" style="display:block;margin-top:10px">Músculo</label><select id="nm">${MUS.map(m=>`<option>${esc(m)}</option>`).join('')}</select><label class="lab" for="nq" style="display:block;margin-top:10px">Equipamento</label><input id="nq" placeholder="Polia, halteres, máquina…"><label class="lab" for="ns" style="display:block;margin-top:10px">Passo a passo (um por linha)</label><textarea id="ns"></textarea><div class="row" style="margin-top:14px;justify-content:flex-end"><button data-a="m-x">Cancelar</button><button class="pri" data-a="save-ex">Criar</button></div>`);break;
 case'save-ex':{const n=$('#nn').value.trim();if(!n){toast('Dá um nome pro exercício');break}R.custom=R.custom||[];R.custom.push({id:'c-'+Date.now(),n,m:$('#nm').value,eq:$('#nq').value.trim()||'—',s:$('#ns').value.split('\n').map(s=>s.trim()).filter(Boolean),e:[]});saveR();closeM();render();toast('Exercício criado');break}
 case'del-ex':{const id=b.dataset.e;R.custom=R.custom.filter(x=>x.id!==id);delete R.videos[id];saveR();closeM();render();break}
 case'add-it':R.plans[pk].items.push(it('supino',3,'8-12',90));saveR();render();break;
 case'rm-it':R.plans[pk].items.splice(ix,1);saveR();render();break;
 case'up':case'down':{const its=R.plans[pk].items,j=a==='up'?ix-1:ix+1;if(j>=0&&j<its.length){[its[ix],its[j]]=[its[j],its[ix]];saveR();render()}break}
 case'add-plan':{const k='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c=>!R.plans[c])||('F'+Date.now());R.plans[k]={n:'Treino '+k,items:[]};saveR();render();break}
 case'rm-plan':ask('Excluir a ficha '+pk+'? Os treinos já registrados continuam no histórico.','Excluir',()=>{delete R.plans[pk];R.week=R.week.map(x=>x===pk?null:x);saveR();render()});break;
 case'reset':ask('Trocar suas fichas pelo modelo ABC? Vídeos e exercícios próprios ficam.','Trocar',()=>{const d=JSON.parse(JSON.stringify(DEF));R.plans=d.plans;R.week=d.week;saveR();render()});break;
 case'del-s':{const id=b.dataset.s;ask('Apagar este treino do histórico?','Apagar',()=>{S=S.filter(s=>s.id!==id);drop(id);render()});break}
 }
});
document.addEventListener('input',ev=>{
 const el=ev.target,f=el.dataset.f;if(!f)return;
 const card=el.closest('[data-ix]'),ix=card?+card.dataset.ix:-1,pc=el.closest('[data-p]'),pk=pc&&pc.dataset.p;
 if(f==='w'||f==='r'){const si=+el.closest('tr').dataset.si;active.items[ix].sets[si][f]=el.value;saveA()}
 else if(f==='note'){active.note=el.value;saveA()}
 else if(f==='libq'){libQ=el.value;const pos=el.selectionStart;render();const n=$('#libq');n.focus();n.setSelectionRange(pos,pos)}
 else if(f==='pname'){R.plans[pk].n=el.value;clearTimeout(saveR.t);saveR.t=setTimeout(saveR,600)}
 else if(f==='isets'||f==='irest'){const v=Math.max(f==='isets'?1:0,Math.round(num(el.value)));R.plans[pk].items[ix][f==='isets'?'sets':'rest']=v;clearTimeout(saveR.t);saveR.t=setTimeout(saveR,600)}
 else if(f==='ireps'){R.plans[pk].items[ix].reps=el.value.trim();clearTimeout(saveR.t);saveR.t=setTimeout(saveR,600)}
});
document.addEventListener('change',ev=>{
 const el=ev.target,f=el.dataset.f;if(!f)return;
 const card=el.closest('[data-ix]'),ix=card?+card.dataset.ix:-1,pc=el.closest('[data-p]'),pk=pc&&pc.dataset.p;
 if(f==='wday'){R.week[+el.dataset.d]=el.value||null;saveR()}
 else if(f==='iex'){R.plans[pk].items[ix].ex=el.value;saveR()}
 else if(f==='pex'){progEx=el.value;render()}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeM()});

const route=()=>{const h=location.hash.slice(1);view=['hoje','semana','exercicios','progresso'].includes(h)?h:'hoje';render()};
addEventListener('hashchange',route);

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
 route();cloud();
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
}
