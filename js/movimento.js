// Sistema de movimento: números rolando (odômetro), entrada em sequência, feedback de salvar
// (esmagar e esticar + ✓), antecipação no toque, metamorfose de ícone, cortina nas imagens,
// destaque de mudança, selo de recorde elástico, esqueleto + confete no fim do treino.
// Não depende do app.js: observa o DOM (MutationObserver) e escuta eventos. O app.js só importa.
// Regras: a ação acontece na hora (nada aqui atrasa um clique); só transform/opacity/clip-path
// (filter só em ícones pequenos e por 150ms); tudo via Web Animations ou transição CSS, então
// qualquer animação pode ser cancelada/revertida no meio. Com prefers-reduced-motion: só fades curtos.

// Tokens (espelham css/movimento.css)
const MOLA='cubic-bezier(.34,1.56,.64,1)',SAIDA='cubic-bezier(.2,.8,.2,1)',ENTRA='cubic-bezier(.16,1,.3,1)';
const D={icone:150,relogio:180,valor:420,pico:750,cascata:170,passo:32,cascataMax:300,cortina:350,flash:600,rm:120};
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// Frequência de uso (js/uso.js): 'cheio' | 'curto' (~1/3 do tempo) | 'nenhum'. Série e stepper: sempre 'nenhum'.
import {nivelMovimento} from './uso.js';
const nivel=acao=>{try{return nivelMovimento(acao)}catch(e){return RM()?'nenhum':'cheio'}};
const escala=acao=>({cheio:1,curto:1/3,nenhum:0})[nivel(acao)];
const $=s=>document.querySelector(s);

/* ---------- utilitários ---------- */
const vivas=new WeakMap();// elemento -> {nome: Animation}; nova animação com o mesmo nome cancela a anterior
function anima(el,kf,op,nome){
 if(!el||!el.animate)return null;
 const m=vivas.get(el)||{};if(nome&&m[nome])m[nome].cancel();
 let a=null;try{a=el.animate(kf,op)}catch(e){return null}
 if(nome){m[nome]=a;vivas.set(el,m)}
 return a;
}
const visivel=el=>{const r=el.getBoundingClientRect();return r.height>0&&r.bottom>0&&r.top<innerHeight};

/* ---------- 1. números rolando (odômetro) ---------- */
// Troca o texto de `el` por `novo` mantendo textContent === novo; os dígitos que mudaram deslizam
// na vertical a partir do texto anterior `o.de`. o.pico: passa por todos os dígitos intermediários.
export function odometro(el,novo,o={}){
 novo=String(novo);const de=o.de==null?null:String(o.de);
 el.classList.add('odo');
 if(de==null||de===novo||RM()||!el.animate){if(el.textContent!==novo)el.textContent=novo;return false}
 const nv=de.match(/\d+/g)||[],nn=novo.match(/\d+/g)||[];
 if(nv.length!==nn.length||!nn.length){el.textContent=novo;return false}
 // direção: o primeiro número diferente (da esquerda) decide se o valor subiu ou desceu
 let sobe=true;for(let i=0;i<nn.length;i++)if(+nn[i]!==+nv[i]){sobe=+nn[i]>+nv[i];break}
 const dur=o.dur||D.valor,ease=o.pico?ENTRA:SAIDA,frag=document.createDocumentFragment(),rolos=[];
 let k=0;
 for(const p of novo.match(/\d+|\D+/g)){
  if(!/^\d/.test(p)){frag.append(p);continue}
  const v0=nv[k++],v=v0.length>=p.length?v0.slice(-p.length):v0.padStart(p.length,' ');
  let txt='';
  for(let i=0;i<p.length;i++){
   const c=p[i],c0=v[i];
   if(c===c0){txt+=c;continue}
   if(txt){frag.append(txt);txt=''}
   const cx=document.createElement('span'),n=document.createElement('span');
   cx.className='odo-d';n.className='odo-i'+(sobe?'':' desce');n.textContent=c;
   const tr=trilha(c0,c,sobe,o.pico);
   n.dataset.de=(sobe?tr:tr.slice().reverse()).join('\n');
   cx.append(n);frag.append(cx);rolos.push([n,tr.length]);
  }
  if(txt)frag.append(txt);
 }
 el.textContent='';el.append(frag);
 const as=rolos.map(([n,q],i)=>anima(n,[{transform:`translateY(${(sobe?q:-q)*100}%)`},{transform:'none'}],
  {duration:dur+(o.pico?(rolos.length-1-i)*60:0),delay:o.atraso||0,easing:ease,fill:'backwards'})).filter(Boolean);
 // terminou: volta a ser texto puro (leitor de tela lê só o valor; nada de rolos sobrando no DOM)
 const fr=[...el.querySelectorAll('.odo-d')];
 Promise.all(as.map(a=>a.finished)).then(()=>{if(fr.every(f=>f.parentNode===el)&&el.textContent===novo)el.textContent=novo},()=>{});
 return true;
}
// dígitos por onde o rolo passa antes de chegar em c (o primeiro é o antigo)
function trilha(c0,c,sobe,pico){
 const d0=/\d/.test(c0)?+c0:null,d=+c;
 if(!pico)return[d0==null?'':String(d0)];
 let x=d0==null?0:d0;const t=[];
 for(let g=0;g<10&&x!==d;g++){t.push(String(x));x=(x+(sobe?1:9))%10}
 return t.length?t:[String(x)];
}

// Alvos do odômetro no app e a chave para lembrar o valor anterior (os elementos são recriados no render)
const ALVO_ODO='#clk,#rt,#bpg,.st b';
const ultimo=new Map();
function chaveOdo(el){
 if(el.id)return'#'+el.id;
 const st=el.closest('.st');if(!st)return null;
 const lab=(st.querySelector('span')||{}).textContent||'';
 return(el.closest('#mbx')?'modal':(location.hash||'#hoje'))+'|'+lab;
}
const pendentes=[];// valores que mudaram atrás do modal: rolam quando ele fecha
function valorMudou(el){
 if(el.closest('.resumo'))return;// o resumo rola na revelação (pico)
 const k=chaveOdo(el);if(!k)return;
 const agora=el.textContent,antes=ultimo.get(k);ultimo.set(k,agora);
 if(antes==null||antes===agora)return;
 const seg=el.id==='clk'||el.id==='rt';
 if(el.id==='bpg'&&!escala('serie'))return;// contador muda ao marcar série: no treino nada mexe
 if(!seg&&$('#modal.on')&&!el.closest('#modal')){pendentes.push([el,antes,agora]);return}
 odometro(el,agora,{de:antes,dur:seg?D.relogio:D.valor});
 if(!seg)destaque(el.closest('.st')||el);
}

/* ---------- 2. entrada em sequência ---------- */
// Só na primeira entrada numa tela (nunca no treino em andamento nem em re-render da mesma tela).
export function cascata(els,o={}){
 const vs=els.filter(e=>e&&e.nodeType===1&&visivel(e));
 const dur=o.dur||D.cascata,max=Math.max(0,(o.total||D.cascataMax)-dur);
 vs.forEach((e,i)=>anima(e,RM()?[{opacity:0},{opacity:1}]:[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],
  {duration:RM()?D.rm:dur,delay:RM()?0:Math.min(i*D.passo,max),easing:SAIDA,fill:'backwards'},'entra'));
 return vs.length;
}
let telaAnt=null,telaAnt0=null;
// js/gestos.js marca <html class="g-trans"> enquanto o card cresce / a tela se transforma
const emTransicao=()=>document.documentElement.classList.contains('g-trans');
function telaDesenhada(){
 const app=$('#app');if(!app)return;
 app.removeAttribute('aria-busy');
 const ativo=!!app.querySelector(':scope > .bar'),chave=(location.hash||'#hoje')+(ativo?':ativo':'');
 if(chave===telaAnt)return;telaAnt=chave;
 if(ativo)return;
 const k=telaAnt0===null?1:escala('aba');telaAnt0=chave;if(!k)return;// primeira tela do app: sempre; trocar aba: conforme o uso
 if(emTransicao())return;// a tela nova chegou por uma View Transition / FLIP (js/gestos.js): nada de cascata por cima
 // a ação fixa (Começar treino) aparece na hora, fora da cascata
 cascata([...app.children].filter(c=>!c.matches('.cta-fixa,.acao-fixa')).flatMap(c=>c.matches('.stats,.lib,.week')?[...c.children]:[c]),{dur:Math.round(D.cascata*k),total:Math.round(D.cascataMax*k)});
}

/* ---------- 3. feedback de salvar: esmagar e esticar + o texto vira ✓ ---------- */
const CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const ESMAGA=[{transform:'scale(1)'},{transform:'scale(1.08,.92)',offset:.3},{transform:'scale(.96,1.04)',offset:.65},{transform:'scale(1)'}];
export function morf(el,o={}){// metamorfose com desfoque: o ícone "vira" o novo
 if(!el)return null;
 return anima(el,RM()?[{opacity:0},{opacity:1}]:[{opacity:0,filter:'blur(4px)',transform:'scale(.8)'},{opacity:1,filter:'blur(0)',transform:'none'}],
  {duration:RM()?D.rm:D.icone,delay:RM()?0:o.atraso||0,easing:SAIDA,fill:'backwards'},'morf');
}
function some(el,atraso){// o inverso: desfoca e encolhe
 return anima(el,RM()?[{opacity:1},{opacity:0}]:[{opacity:1,filter:'blur(0)',transform:'none'},{opacity:0,filter:'blur(4px)',transform:'scale(.8)'}],
  {duration:RM()?D.rm:D.icone,delay:RM()?0:atraso||0,easing:SAIDA,fill:'forwards'},'morf');
}
export function sucesso(el,o={}){
 if(!el)return;
 el.classList.add('mv-sucesso');clearTimeout(el._mvT);
 if(!RM())anima(el,ESMAGA,{duration:380,easing:'ease-out'},'esmaga');
 if(o.icone){// o próprio conteúdo já é o ícone (✓ da série): só a metamorfose
  morf(embrulha(el));el._mvT=setTimeout(()=>el.classList.remove('mv-sucesso'),700);return;
 }
 const rot=embrulha(el);let ok=el.querySelector(':scope > .mv-ok');
 if(!ok){ok=document.createElement('span');ok.className='mv-ok';ok.innerHTML=CHECK;el.append(ok)}
 if(getComputedStyle(el).position==='static')el.classList.add('mv-rel');
 some(rot);morf(ok,{atraso:60});
 el._mvT=setTimeout(()=>{// volta: ✓ some, texto reaparece
  if(o.fica)return;
  const a=some(ok);morf(rot,{atraso:40});
  const fim=()=>{ok.remove();desembrulha(el);el.classList.remove('mv-sucesso','mv-rel')};
  a?a.finished.then(fim,()=>{}):fim();
 },o.segura||900);
}
function embrulha(el){
 let r=el.querySelector(':scope > .mv-rot');if(r)return r;
 r=document.createElement('span');r.className='mv-rot';
 [...el.childNodes].forEach(n=>{if(!(n.classList&&n.classList.contains('mv-ok')))r.append(n)});
 el.prepend(r);return r;
}
function desembrulha(el){const r=el.querySelector(':scope > .mv-rot');if(r)r.replaceWith(...r.childNodes)}
// Botão que some ao salvar (modal fecha/redesenha): um "fantasma" no mesmo lugar faz o ✓ e desaparece.
const ESTILO=['backgroundColor','color','borderRadius','fontFamily','fontSize','fontWeight','padding','display','alignItems','justifyContent','boxShadow','lineHeight'];
function foto(b){const cs=getComputedStyle(b),e={};ESTILO.forEach(k=>e[k]=cs[k]);return{r:b.getBoundingClientRect(),e,html:b.innerHTML}}
function fantasma(f){
 if(!f||!f.r.width)return null;
 const g=document.createElement('button');g.className='mv-fantasma';g.tabIndex=-1;g.setAttribute('aria-hidden','true');g.innerHTML=f.html;
 Object.assign(g.style,f.e,{left:f.r.left+'px',top:f.r.top+'px',width:f.r.width+'px',height:f.r.height+'px'});
 document.body.append(g);sucesso(g,{fica:true});
 if(RM()){setTimeout(()=>g.remove(),600);return g}
 anima(g,[{opacity:1},{opacity:0}],{duration:220,delay:620,fill:'forwards'})?.finished.then(()=>g.remove(),()=>g.remove());
 return g;
}
// chave estável para achar o "mesmo" botão depois do render
function chave(b){
 const at=['a','e','p','k','d'].filter(k=>b.dataset[k]!=null).map(k=>`[data-${k}="${CSS.escape(b.dataset[k])}"]`).join('');
 let pre='';for(const k of['p','ix','si']){const c=b.parentElement&&b.parentElement.closest(`[data-${k}]`);if(c)pre+=`[data-${k}="${CSS.escape(c.dataset[k])}"] `}
 return pre+at;
}
const SALVA=new Set(['save-v','save-ex','check','finish','add-plan','add-it']);
document.addEventListener('click',ev=>{
 const b=ev.target.closest&&ev.target.closest('[data-a]');if(!b)return;
 const a=b.dataset.a;
 if(a==='mid-pp'){requestAnimationFrame(()=>morf(b.querySelector('svg')));return}
 if(a==='mid-fonte'){requestAnimationFrame(()=>{morf($('#mid .mid-sel button.on'))});return}
 if(!SALVA.has(a))return;
 const f=foto(b),k=chave(b),antes=a==='check'?valoresSerie(b):null,feita=b.getAttribute('aria-pressed')==='true';
 // depois do handler do app (que roda em seguida, na mesma hora): confere se salvou e anima
 requestAnimationFrame(()=>{
  let n=null;try{n=b.isConnected?b:document.querySelector(k)}catch(e){}
  if(a==='check'){
   if(!n||!escala('serie'))return;// marcar série nunca anima (frequência de uso); o código fica para quem mudar a regra
   const row=n.closest('.set');
   if(!feita&&row&&row.classList.contains('ok')){sucesso(n,{icone:true});autoPreenchido(row,antes)}
   else if(feita)morf(embrulha(n));
  }
  else if(a==='save-v'){if(!$('#vurl[aria-invalid=true]'))n&&n!==b&&visivel(n)?sucesso(n):fantasma(f)}
  else if(a==='save-ex'){if(!$('#modal.on'))fantasma(f)}
  else if(a==='finish'){if($('#mbx .resumo'))fantasma(f)}
  else if(n&&visivel(n))sucesso(n);else fantasma(f);
 });
},true);
// Edições da Semana salvam sozinhas: o indicador do topo vira "✓ Salvo" e volta.
const EDITA=['wday','iex','pname','isets','irest','ireps','ikg','iinc','ism','rot'];
document.addEventListener('change',ev=>{
 const f=ev.target.dataset&&ev.target.dataset.f;if(!EDITA.includes(f))return;
 const s=$('#sync');if(!s)return;
 if(s._orig==null)s._orig=s.textContent;
 s.textContent='✓ Salvo';s.classList.add('mv-salvo-tag');morf(s);clearTimeout(s._t);
 s._t=setTimeout(()=>{if(s.textContent==='✓ Salvo'){s.textContent=s._orig;morf(s)}s._orig=null;s.classList.remove('mv-salvo-tag')},1400);
});

/* ---------- 4. antecipação: encolhe no pointerdown, volta com mola ---------- */
// os − e + do stepper ficam de fora: são segurados para repetir e já escurecem no :active
const APERTA='button:not(.sb),nav a,summary,.ex-mini';
let apertado=null;
const solta=()=>{if(apertado){apertado.classList.remove('mv-aperto');apertado=null}};
// Toque cancelado (o navegador assumiu a rolagem, ou um gesto de arrasto começou): o botão volta ao
// tamanho de onde está, sem a mola (a passada da mola pareceria um salto embaixo do dedo).
export function cancelarAperto(){
 const b=apertado;if(!b)return;apertado=null;
 b.classList.add('mv-cancela');b.classList.remove('mv-aperto');
 clearTimeout(b._mvC);b._mvC=setTimeout(()=>b.classList.remove('mv-cancela'),200);
}
document.addEventListener('pointerdown',ev=>{
 if(ev.button>0)return;solta();
 const b=ev.target.closest&&ev.target.closest(APERTA);if(!b||b.disabled)return;
 apertado=b;b.classList.add('mv-aperto');
},{passive:true,capture:true});
addEventListener('pointerup',solta,{passive:true,capture:true});
['pointercancel','dragstart'].forEach(t=>addEventListener(t,cancelarAperto,{passive:true,capture:true}));
addEventListener('blur',solta);

/* ---------- 6. cortina nas imagens ---------- */
function cortina(img){
 if(img._mv)return;img._mv=1;
 // miniatura do treino nasce sem src (js/midia.js, soltarMiniaturas): o relógio da cortina começa quando o src chega
 if(!img.getAttribute('src')&&img.hasAttribute('data-src')){const o=new MutationObserver(()=>{if(!img.getAttribute('src'))return;o.disconnect();cortinaJa(img)});o.observe(img,{attributes:true,attributeFilter:['src']});return}
 cortinaJa(img);
}
function cortinaJa(img){
 if(img.complete&&img.naturalWidth)return;// já estava em cache: aparece sem animação
 const t0=performance.now();
 img.addEventListener('load',()=>{
  if(performance.now()-t0<40||!img.isConnected)return;// veio do cache na hora
  anima(img,RM()?[{opacity:0},{opacity:1}]:[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:RM()?D.rm:D.cortina,easing:SAIDA},'cortina');
 },{once:true});
}

/* ---------- 9. destaque de mudança (change blindness) ---------- */
export function destaque(el){
 if(!el)return;
 if(getComputedStyle(el).position==='static')el.classList.add('mv-rel');
 el.classList.add('mv-fl');
 if(RM()){el.classList.add('mv-fl-on');clearTimeout(el._flT);el._flT=setTimeout(()=>el.classList.remove('mv-fl-on'),D.flash);return}
 anima(el,[{opacity:.15},{opacity:0}],{duration:D.flash,easing:'ease-out',pseudoElement:'::after'},'flash');
}
function valoresSerie(b){const r=b.closest('.set');return r?[...r.querySelectorAll('input')].map(i=>i.value):null}
function autoPreenchido(row,antes){
 if(!antes)return;
 [...row.querySelectorAll('input')].forEach((i,k)=>{if(antes[k]===''&&i.value!=='')destaque(i.closest('.stp')||i.closest('.fw,.fr')||i.parentElement)});
}
const sugestoes=new Map();
function sugestao(el){
 const card=el.closest('.ex'),id=card&&(card.querySelector('[data-a=info]')||{dataset:{}}).dataset.e;if(!id)return;
 const t=el.textContent,a=sugestoes.get(id);sugestoes.set(id,t);
 if(a!=null&&a!==t)destaque(el);
}

/* ---------- 8. pico: selo de recorde elástico ---------- */
function seloRecorde(s){
 if(RM())return anima(s,[{opacity:0},{opacity:1}],{duration:D.rm});
 anima(s,[{transform:'scale(.3) rotate(-14deg)',opacity:0},{transform:'scale(1.28) rotate(5deg)',opacity:1,offset:.42},
  {transform:'scale(.9) rotate(-2deg)',offset:.66},{transform:'scale(1.06)',offset:.84},{transform:'none',opacity:1}],{duration:720,easing:'ease-out'},'selo');
}

/* ---------- 8 + 11. fim do treino: esqueleto com etapas, depois revela com números, cascata e confete ---------- */
const ETAPAS=['Somando volume…','Conferindo recordes…','Pronto!'];
function resumo(res){
 const bx=res.closest('#mbx');if(!bx||res._mv)return;res._mv=1;
 const k=escala('finalizar');if(!k)return;// virou rotina: resumo direto, sem cerimônia
 res._k=k;
 res.classList.add('mv-esconde');
 const sk=document.createElement('div');sk.className='mv-esq';sk.setAttribute('aria-hidden','true');
 sk.innerHTML='<div class="sk sk-t"></div><div class="sk-lin"><div class="sk sk-st"></div><div class="sk sk-st"></div><div class="sk sk-st"></div></div><div class="sk sk-l"></div><div class="sk sk-l sk-c"></div><p class="mv-etapa"><span>'+ETAPAS[0]+'</span></p>';
 bx.append(sk);
 const et=sk.querySelector('.mv-etapa span');
 const passo=i=>()=>{if(!sk.isConnected)return;et.textContent=ETAPAS[i];morf(et)};
 setTimeout(passo(1),300*k);setTimeout(passo(2),580*k);
 setTimeout(()=>revela(res,sk),800*k);
}
function revela(res,sk){
 if(!res.isConnected){sk.remove();return}
 const a=anima(sk,[{opacity:1},{opacity:0}],{duration:RM()?D.rm:150,fill:'forwards'});
 a?a.finished.then(()=>sk.remove(),()=>sk.remove()):sk.remove();
 res.classList.remove('mv-esconde');
 const k=res._k||1;
 cascata([...res.children].flatMap(c=>c.matches('.stats,ul')?[...c.children]:[c]),{total:Math.round(360*k),dur:Math.round(D.cascata*Math.max(k,.5))});
 res.querySelectorAll('.st b').forEach((b,i)=>{const v=b.textContent;odometro(b,v,{de:v.replace(/\d/g,'0'),dur:Math.round(D.pico*k),pico:true,atraso:(60+i*40)*k})});
 res.querySelectorAll('li.pr').forEach((li,i)=>setTimeout(()=>seloRecorde(li),260+i*80));
 if(!RM()&&k===1)confete(bx(res));
}
const bx=res=>res.closest('#mbx');
export function confete(alvo){
 if(RM()||!alvo)return null;
 const r=alvo.getBoundingClientRect(),c=document.createElement('canvas'),W=innerWidth,H=innerHeight;
 c.className='confete';c.width=W;c.height=H;c.setAttribute('aria-hidden','true');document.body.append(c);
 const g=c.getContext('2d');if(!g){c.remove();return null}
 const cores=['#ff5a1f','#ffd23f','#ffb08f','#f3efe7'],t0=performance.now(),x0=r.left+r.width/2,y0=r.top+28;
 const ps=Array.from({length:42},(_,k)=>{const an=-Math.PI/2+(Math.random()-.5)*2.6,v=5+Math.random()*6;return{x:x0+(Math.random()-.5)*r.width*.5,y:y0,vx:Math.cos(an)*v,vy:Math.sin(an)*v,c:cores[k%4],s:4+Math.random()*5,r:Math.random()*6}});
 const f=t=>{const k=(t-t0)/1000;g.clearRect(0,0,W,H);if(k>=1||!c.isConnected){c.remove();return}g.globalAlpha=1-k*k;
  ps.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.32;p.vx*=.99;p.r+=.18;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()});requestAnimationFrame(f)};
 requestAnimationFrame(f);return c;
}

/* ---------- 10. aviso de versão nova dentro do conteúdo (não faixa no topo) ---------- */
function avisoVersao(el){
 const topo=$('.top');if(!topo||el.parentElement===topo)return;
 topo.append(el);el.classList.add('mv-inline');
}

/* ---------- observador ---------- */
function varre(n,set){
 if(n.nodeType!==1)return;
 if(n.matches(ALVO_ODO))set.odo.add(n);
 n.querySelectorAll(ALVO_ODO).forEach(e=>set.odo.add(e));
 const imgs=n.matches('img')?[n]:n.querySelectorAll('img[data-mid],img[data-yt-capa]');imgs.forEach(cortina);
 (n.matches('.selo.just')?[n]:n.querySelectorAll('.selo.just')).forEach(seloRecorde);
 (n.matches('.resumo')?[n]:n.querySelectorAll('.resumo')).forEach(resumo);
 (n.matches('.sug')?[n]:n.querySelectorAll('.sug')).forEach(sugestao);
 if(n.id==='atualizar')avisoVersao(n);
}
const obs=new MutationObserver(recs=>{
 const set={odo:new Set()};let tela=false;
 for(const r of recs){
  const t=r.target;
  if(r.type==='attributes'){
   if(r.attributeName==='placeholder'){if(escala('serie')&&r.oldValue!==t.getAttribute('placeholder')&&r.oldValue!=null)destaque(t.closest('.stp')||t.closest('.fw,.fr'))}
   else if(t.matches('nav a')){if(t.classList.contains('on')&&!/(^|\s)on(\s|$)/.test(r.oldValue||''))morf(t.querySelector('svg'))}
   else if(t.id==='modal'&&!t.classList.contains('on')&&/(^|\s)on(\s|$)/.test(r.oldValue||''))setTimeout(rolaPendentes,120);
   continue;
  }
  if(t.id==='app'&&![...r.addedNodes].every(n=>n.nodeType!==1||n.hasAttribute('data-lote')))tela=true;// data-lote: resto da tela do treino (js/app.js), não é tela nova
  if(t.id==='toast'&&/Dados importados/.test(t.textContent)){const b=$('[data-a=bk-imp]');b&&sucesso(b)}
  const alvo=t.closest&&t.closest(ALVO_ODO);if(alvo)set.odo.add(alvo);
  r.addedNodes.forEach(n=>varre(n,set));
 }
 set.odo.forEach(e=>e.isConnected&&valorMudou(e));
 if(tela)telaDesenhada();
 obs.takeRecords();// descarta as mudanças que este próprio callback fez
});
function rolaPendentes(n=0){
 if(emTransicao()&&n<20)return setTimeout(()=>rolaPendentes(n+1),50);// o modal ainda está encolhendo até o card
 pendentes.splice(0).forEach(([el,de,ag])=>{if(el.isConnected&&el.textContent===ag){odometro(el,ag,{de});destaque(el.closest('.st')||el)}});
}
// ícone do aviso de sugestão (data-URI em css/movimento.css): decodifica no ócio da tela inicial; sem isso o decode
// síncrono do SVG entra no 1º quadro de "Começar treino" (~6 ms com CPU 4x). A imagem fica no cache do documento.
function aquecerIcones(){
 const el=document.createElement('div');el.className='sug';el.hidden=true;document.body.append(el);
 const m=/^url\("(.+)"\)$/.exec(getComputedStyle(el,'::before').backgroundImage);el.remove();
 if(m){const i=new Image();aquecerIcones.img=i;i.src=m[1];i.decode&&i.decode().catch(()=>{})}
}
function liga(){
 obs.observe(document.body,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['class','placeholder']});
 const set={odo:new Set()};varre(document.body,set);set.odo.forEach(e=>{const k=chaveOdo(e);k&&ultimo.set(k,e.textContent)});
 if($('#app')&&!$('#app .sk-tela'))telaDesenhada();
 // iOS só aplica :active/pointer em botões com algum listener de toque
 document.addEventListener('touchstart',()=>{},{passive:true});
 (window.requestIdleCallback||setTimeout)(aquecerIcones);
}
document.body?liga():addEventListener('DOMContentLoaded',liga);
