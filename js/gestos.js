// Gestos e transições (estilos em css/gestos.css).
// 1. Elemento compartilhado: o card tocado cresce até virar o detalhe e encolhe de volta ao fechar
//    (View Transitions API; FLIP com Web Animations onde ela não existe). Interrompível.
// 2. Metamorfose: o card laranja do treino do dia vira a barra do treino em andamento (e volta ao descartar).
// 3. Arremesso: o sheet sai pela alça com a velocidade do dedo; linha de série → direita conclui, esquerda apaga.
// 4. Elástico no fim dos scrollers internos (fora do iOS, que já faz isso sozinho).
// 5. Carrosséis com encaixe onde ainda há faixa rolável (semana, chips): setas, teclado e indicador de posição.
// app.js só chama G.abrir / G.fechar / G.metamorfose e ligarGestos({fechar}).
// Convivência com js/movimento.js (uma animação por elemento, nunca duas):
// - com card de origem, quem anima o sheet é daqui; o movimento.css só dá o fundo desfocado (#modal.g-dono
//   desliga a mola dele). Sem card (resumo, confirmações, criar exercício) vale a mola do movimento.css;
// - enquanto uma transição daqui roda, <html> tem .g-trans: o movimento.js não faz cascata por cima;
// - ao começar o arrasto de uma série, a antecipação do toque é cancelada (cancelarAperto).
// Quanto anima segue o uso (js/uso.js): 'cheio' anima inteiro, 'curto' ~1/3 do tempo, 'nenhum' troca na hora.
// Gestos sempre funcionam; só o que acontece depois de soltar o dedo respeita o nível.
import {nivelMovimento} from './uso.js';
import {cancelarAperto} from './movimento.js';

const $=(s,r=document)=>r.querySelector(s);
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
const temVT=()=>typeof document.startViewTransition==='function';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
const T_ABRIR=320,T_FECHAR=220;
const nivel=a=>{try{return nivelMovimento(a)}catch(e){return RM()?'nenhum':'cheio'}};
const fator=nv=>nv==='curto'?.35:1;
const classeVT=(nv,base)=>[base].concat(nv==='curto'?['g-vt-curto']:[]);
// transições em andamento (View Transition ou FLIP): marcam <html class="g-trans"> para o movimento.js
const ativas=new Set();
function trans(){const t={};ativas.add(t);document.documentElement.classList.add('g-trans');return t}
function fimTrans(t){ativas.delete(t);if(!ativas.size)document.documentElement.classList.remove('g-trans')}
// o sheet está nas mãos do gestos.js (ver css/gestos.css)
let donoT=0;
function dono(on){clearTimeout(donoT);const m=$('#modal');m&&m.classList.toggle('g-dono',on)}
// depois de fechar, solta só quando o modal já sumiu (soltar na hora reativaria a mola do movimento.css a meio caminho)
function soltarDono(){clearTimeout(donoT);donoT=setTimeout(()=>{if(st.fase==='fechado'&&!$('#modal.on'))dono(false)},220)}
// nomes de transição: some com todos os que sobraram (o modal fechado continua desenhado com visibility:hidden)
function limparNomes(){if(st.vt)return;document.querySelectorAll('[style*="view-transition-name"]').forEach(el=>el.style.viewTransitionName='')}
const elast=(d,teto)=>teto*(1-1/(d*.35/teto+1));// resistência: ~d*0.35 no começo, nunca passa do teto

/* ---------- molas ---------- */
// Progresso 0→1 com leve passada, amostrado a 60 fps (para linear() e para quadros do FLIP).
function curvaMola(ms,k=280,c=25){
 const n=Math.max(2,Math.round(ms*60/1000)),dt=1/240;let x=-1,v=0;const out=[0];
 for(let i=1;i<n;i++){for(let j=0;j<4;j++){v+=(-k*x-c*v)*dt;x+=v*dt}out.push(1+x)}
 out.push(1);return out;
}
// Mola de x0 (px) até 0 partindo da velocidade do dedo (px/ms).
function molaPx(x0,v0,k=380,c=30){
 const dt=1/240;let x=x0,v=v0*1000;const out=[x0];
 for(let i=0;i<150;i++){for(let j=0;j<4;j++){v+=(-k*x-c*v)*dt;x+=v*dt}out.push(x);if(Math.abs(x)<.4&&Math.abs(v)<8)break}
 out[out.length-1]=0;return out;
}
function voltarMola(el,x0,v0,fmt,sem){
 if(sem||RM()||!x0){el.style.transform='';return null}
 const a=molaPx(x0,v0);el.style.transform='';
 return el.animate(a.map(x=>({transform:fmt(x)})),{duration:(a.length-1)*1000/60,easing:'linear'});
}
const MOLA_CSS=curvaMola(T_ABRIR);
if(window.CSS&&CSS.supports('animation-timing-function','linear(0, 1)'))document.documentElement.style.setProperty('--g-mola',`linear(${MOLA_CSS.map(p=>+p.toFixed(4)).join(',')})`);

// Velocidade do dedo nos últimos ~100 ms (px/ms).
class Rastro{
 constructor(){this.p=[]}
 add(t,v){this.p.push([t,v]);while(this.p.length>2&&t-this.p[0][0]>100)this.p.shift()}
 vel(agora){const a=this.p[0],b=this.p[this.p.length-1];if(!a||b[0]-a[0]<1||agora-b[0]>80)return 0;return(b[1]-a[1])/(b[0]-a[0])}
}
const desloc=el=>{const t=getComputedStyle(el).transform;if(!t||t==='none')return{x:0,y:0};const m=new DOMMatrix(t);return{x:m.m41,y:m.m42}};

/* ---------- 1. elemento compartilhado ---------- */
let ctx={fechar:()=>{}};
const st={fase:'fechado',origem:null,sel:null,vt:null,anim:null,filhos:[],direto:false};
const visivel=el=>{if(!el||!el.isConnected)return false;const r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight};
function partesOrigem(b){
 const card=b.closest('.lib button, .ex > .row')||b;
 return{card,mid:card.querySelector('.anim'),tt:card.querySelector('h3, b')};
}
function partesDestino(){
 const bx=$('#mbx'),dentro=el=>{if(!el)return null;const a=el.getBoundingClientRect(),b=bx.getBoundingClientRect();return a.bottom>b.top&&a.top<b.bottom?el:null};
 return{card:bx,mid:dentro(bx.querySelector('.anim-g')),tt:dentro(bx.querySelector('h2'))};
}
function nomear(p,on){if(!p)return;[['card','g-card'],['mid','g-mid'],['tt','g-tt']].forEach(([k,n])=>{const el=p[k];if(el)el.style.viewTransitionName=on?n:''})}
function seletorOrigem(b){
 const e=b.dataset.e,ex=b.closest('.ex[data-ix]');if(e==null)return null;
 return(ex?`.ex[data-ix="${ex.dataset.ix}"] `:'.lib ')+`[data-a=info][data-e="${CSS.escape(e)}"]`;
}
function acharOrigem(){
 if(st.origem&&st.origem.isConnected)return st.origem;
 try{return st.sel?$('#app').querySelector(st.sel):null}catch(e){return null}
}
const animsVT=()=>document.getAnimations().filter(a=>a.effect&&String(a.effect.pseudoElement||'').startsWith('::view-transition'));
// fundo escuro do modal com opacidade própria (para acompanhar o dedo e o FLIP)
function fundo(v,ms){
 const m=$('#modal');m.classList.add('g-arr');
 m.style.setProperty('--g-fundo-t',(ms||0)+'ms');m.style.setProperty('--g-fundo',v);
}
function fundoInicio(v){const m=$('#modal');m.classList.add('g-arr');m.style.setProperty('--g-fundo-t','0ms');m.style.setProperty('--g-fundo',v);getComputedStyle(m,'::before').opacity}
function fundoFim(){const m=$('#modal');m.classList.remove('g-arr');m.style.removeProperty('--g-fundo');m.style.removeProperty('--g-fundo-t')}
// só as animações daqui (Web Animations): as transições CSS do movimento.css seguem do ponto onde estão
const minhas=el=>el.getAnimations().filter(a=>!(a instanceof CSSTransition||a instanceof CSSAnimation));
function limparBx(){const bx=$('#mbx');if(!bx)return;minhas(bx).forEach(a=>a.cancel());[...bx.children].forEach(f=>minhas(f).forEach(a=>a.cancel()));bx.style.transform='';bx.style.transformOrigin='';fundoFim()}

function abrir(b,fn){
 if(st.vt){try{st.vt.skipTransition()}catch(e){}}
 if(st.anim){limparBx();st.anim=null}
 st.origem=b;st.sel=seletorOrigem(b);st.direto=false;
 try{b.focus({preventScroll:true})}catch(e){}// no iPhone o toque não foca: o modal precisa saber para onde devolver o foco
 const o=partesOrigem(b),nv=nivel('modal');
 // sem crescer (movimento reduzido, uso frequente, card fora da tela): a janela entra pelo movimento.css
 // (fade curto com movimento reduzido, mola sem card visível, nada com 'nenhum')
 if(RM()||nv==='nenhum'||!visivel(o.card)){dono(false);fn();st.fase='aberto';return}
 dono(true);const tk=trans();
 if(temVT()){
  const html=document.documentElement,cl=classeVT(nv,'g-vt-abrir');st.fase='abrindo';
  nomear(o,true);html.classList.add(...cl);
  let vt;
  try{vt=document.startViewTransition(()=>{nomear(o,false);fn();nomear(partesDestino(),true)})}catch(e){nomear(o,false);html.classList.remove(...cl);fn();st.fase='aberto';dono(false);fimTrans(tk);return}
  st.vt=vt;vt.ready.catch(()=>{});vt.updateCallbackDone.catch(()=>{});
  vt.finished.catch(()=>{}).finally(()=>{html.classList.remove(...cl);nomear(o,false);if(st.vt===vt){st.vt=null;if(st.fase==='abrindo')st.fase='aberto'}
   if(st.fase==='aberto'&&!sh)dono(false);fimTrans(tk);limparNomes()});
  return;
 }
 const r0=o.card.getBoundingClientRect();fn();flipAbrir(r0,T_ABRIR*fator(nv),tk);
}
function flipAbrir(r0,T=T_ABRIR,tk){
 const bx=$('#mbx'),r1=bx.getBoundingClientRect();if(!r1.width||!r1.height){st.fase='aberto';dono(false);fimTrans(tk);return}
 const sx=r0.width/r1.width,sy=r0.height/r1.height,dx=r0.left-r1.left,dy=r0.top-r1.top;
 bx.style.transformOrigin='0 0';
 st.fase='abrindo';
 st.anim=bx.animate(MOLA_CSS.map(p=>({transform:`translate(${dx*(1-p)}px,${dy*(1-p)}px) scale(${sx+(1-sx)*p},${sy+(1-sy)*p})`})),{duration:T,easing:'linear'});
 st.filhos=[...bx.children].map(f=>f.animate([{opacity:0},{opacity:0,offset:.3},{opacity:1}],{duration:T,easing:'ease-out'}));
 fundoInicio(0);requestAnimationFrame(()=>fundo(1,T));
 const a=st.anim;a.onfinish=()=>{fimTrans(tk);if(st.anim!==a)return;st.anim=null;st.filhos=[];bx.style.transformOrigin='';fundoFim();if(st.fase==='abrindo'){st.fase='aberto';dono(false)}};
 a.oncancel=()=>fimTrans(tk);
}

function fechar(fn){
 const m=$('#modal');
 if(!m||!m.classList.contains('on')){st.fase='fechado';return fn()}
 const bx=$('#mbx'),detalhe=!!bx.querySelector('.mid');
 const fim=()=>{st.fase='fechado';st.origem=st.sel=null;soltarDono();limparNomes()};
 if(st.direto){st.direto=false;fn();limparBx();fim();return}// depois do arremesso (g-dono: a janela já saiu pela borda)
 if(!detalhe||!st.sel){if(st.vt){try{st.vt.skipTransition()}catch(e){}}limparBx();fn();fim();return}
 // fechou no meio da abertura: a mesma animação volta para trás, do ponto em que estava
 if(st.fase==='abrindo'&&st.vt){
  const as=animsVT(),vt=st.vt;st.fase='fechando';const tk=trans();
  let pronto=false;
  const feito=()=>{if(pronto)return;pronto=true;if(st.vt===vt)st.vt=null;nomear(partesDestino(),false);fn();fim();fimTrans(tk)};
  // rede de segurança: se a transição terminar/for desmontada antes de a volta acabar (corrida com o último quadro),
  // as animações são canceladas sem 'finish' — fecha assim mesmo (antes o modal ficava aberto e o foco não voltava)
  vt.finished.then(feito,feito);
  if(!as.length){try{vt.skipTransition()}catch(e){}vt.updateCallbackDone.then(feito,feito);return}
  let falta=as.length;const um=()=>{if(--falta===0)feito()};
  as.forEach(a=>{a.addEventListener('finish',um,{once:true});a.addEventListener('cancel',feito,{once:true});a.updatePlaybackRate(-T_ABRIR/T_FECHAR);if(a.playState!=='running')a.play()});
  return;
 }
 if(st.fase==='abrindo'&&st.anim){
  const a=st.anim;st.fase='fechando';const tk=trans();
  [a,...st.filhos].forEach(x=>x.updatePlaybackRate(-T_ABRIR/T_FECHAR));fundo(0,T_FECHAR);
  a.onfinish=()=>{st.anim=null;st.filhos=[];fn();limparBx();fim();fimTrans(tk)};
  return;
 }
 if(st.vt){try{st.vt.skipTransition()}catch(e){}}
 const alvo=acharOrigem(),o=alvo&&partesOrigem(alvo),nv=nivel('modal');
 // sem encolher: a janela sai pelo movimento.css (mola/fade), sem g-dono
 if(RM()||nv==='nenhum'||!o||!visivel(o.card)){limparBx();dono(false);fn();fim();return}
 dono(true);const tk=trans();
 if(temVT()){
  const html=document.documentElement,cl=classeVT(nv,'g-vt-fechar');st.fase='fechando';
  html.classList.add(...cl);const d=partesDestino();nomear(d,true);
  let vt;
  try{vt=document.startViewTransition(()=>{nomear(d,false);fn();nomear(o,true)})}catch(e){nomear(d,false);html.classList.remove(...cl);fn();fim();fimTrans(tk);return}
  st.vt=vt;vt.ready.catch(()=>{});vt.updateCallbackDone.catch(()=>{});
  vt.finished.catch(()=>{}).finally(()=>{html.classList.remove(...cl);nomear(o,false);nomear(d,false);if(st.vt===vt)st.vt=null;if(st.fase==='fechando')fim();fimTrans(tk);limparNomes()});
  return;
 }
 // FLIP: o sheet encolhe até o card de origem e só então o modal fecha
 const r1=bx.getBoundingClientRect(),r0=o.card.getBoundingClientRect();
 const t=`translate(${r0.left-r1.left}px,${r0.top-r1.top}px) scale(${r0.width/r1.width},${r0.height/r1.height})`;
 const T=T_FECHAR*fator(nv);
 st.fase='fechando';bx.style.transformOrigin='0 0';m.style.pointerEvents='none';
 const a=bx.animate([{transform:'none'},{transform:t}],{duration:T,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});
 [...bx.children].forEach(f=>f.animate([{opacity:1},{opacity:0,offset:.6},{opacity:0}],{duration:T,fill:'forwards'}));
 fundoInicio(1);requestAnimationFrame(()=>fundo(0,T));
 st.anim=a;a.onfinish=()=>{st.anim=null;m.style.pointerEvents='';fn();limparBx();fim();fimTrans(tk)};
}

/* ---------- 2. metamorfose: card do treino do dia ⇄ barra do treino ---------- */
// card laranja → barra do treino; botão fixo "Começar treino" → barra de ação "✓ Concluir série"; itens da lista → títulos dos cards
function partesTreino(){
 const h=$('#app .hero'),c=$('#app .cta-fixa');
 if(h&&c&&c.querySelector('[data-a=start]'))return{box:h,tt:h.querySelector('h2'),cta:c,itens:[...h.querySelectorAll('li')]};
 const b=$('#app .bar');
 if(b)return{box:b,tt:b.querySelector('.bn'),cta:$('#app .acao-fixa'),itens:[...document.querySelectorAll('#app .ex[data-ix] h3')]};
 return null;
}
// lê todas as posições antes de escrever o primeiro nome: intercalar leitura e escrita força um layout por item
function nomearTreino(p,on){if(!p)return;const vis=on?p.itens.map(visivel):null;p.box.style.viewTransitionName=on?'g-card':'';if(p.tt)p.tt.style.viewTransitionName=on?'g-tt':'';if(p.cta)p.cta.style.viewTransitionName=on?'g-cta':'';p.itens.forEach((el,i)=>{if(!on||vis[i])el.style.viewTransitionName=on?'g-li-'+i:''})}
function metamorfose(fn){
 const p0=partesTreino(),nv=nivel('comecar');
 if(RM()||nv==='nenhum'||!p0||!visivel(p0.box)){fn();return}
 cancelarAperto();// o botão é trocado pela barra de ação: nada do movimento.js fica rodando nele
 const tk=trans();
 if(temVT()){
  const html=document.documentElement,cl=classeVT(nv,'g-vt-abrir');html.classList.add(...cl);nomearTreino(p0,true);let p1=null;
  let vt;try{vt=document.startViewTransition(()=>{nomearTreino(p0,false);fn();p1=partesTreino();nomearTreino(p1,true)})}catch(e){nomearTreino(p0,false);html.classList.remove(...cl);fn();fimTrans(tk);return}
  vt.ready.catch(()=>{});vt.updateCallbackDone.catch(()=>{});
  vt.finished.catch(()=>{}).finally(()=>{html.classList.remove(...cl);nomearTreino(p0,false);nomearTreino(p1,false);fimTrans(tk);limparNomes()});
  return;
 }
 const r0=p0.box.getBoundingClientRect();fn();
 const p1=partesTreino();if(!p1){fimTrans(tk);return}const r1=p1.box.getBoundingClientRect();if(!r1.width||!r1.height){fimTrans(tk);return}
 const sx=r0.width/r1.width,sy=r0.height/r1.height,dx=r0.left-r1.left,dy=r0.top-r1.top;
 const T=T_ABRIR*fator(nv);
 const a=p1.box.animate(MOLA_CSS.map(p=>({transformOrigin:'0 0',transform:`translate(${dx*(1-p)}px,${dy*(1-p)}px) scale(${sx+(1-sx)*p},${sy+(1-sy)*p})`})),{duration:T,easing:'linear'});
 a.onfinish=a.oncancel=()=>fimTrans(tk);
 [...p1.box.children].forEach(f=>f.animate([{opacity:0},{opacity:0,offset:.3},{opacity:1}],{duration:T}));
}

/* ---------- histórico do Progresso: o item cresce no lugar (FLIP) ---------- */
function seguintes(d){
 const out=[];let el=d;
 while(el&&el.id!=='app'){let s=el.nextElementSibling;while(s){out.push(s);s=s.nextElementSibling}el=el.parentElement}
 return out;
}
document.addEventListener('click',e=>{
 const s=e.target.closest('details.hs>summary');if(!s||RM())return;
 const d=s.parentElement,abrindo=!d.open,els=seguintes(d),antes=els.map(el=>el.getBoundingClientRect().top);
 requestAnimationFrame(()=>{
  els.forEach((el,i)=>{const dy=antes[i]-el.getBoundingClientRect().top;if(Math.abs(dy)>.5)voltarMola(el,dy,0,y=>`translateY(${y}px)`)});
  if(abrindo&&d.open)[...d.children].filter(c=>c!==s).forEach((c,i)=>c.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:220,delay:i*25,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'}));
 });
},true);

/* ---------- 3a. sheet: arrastar pela alça e arremessar ---------- */
const ALCA='<div class="g-alca" aria-hidden="true"><i></i></div>';
let sh=null;
function garantirAlca(){const bx=$('#mbx');if(bx&&!(bx.firstElementChild&&bx.firstElementChild.classList.contains('g-alca')))bx.insertAdjacentHTML('afterbegin',ALCA)}
document.addEventListener('pointerdown',e=>{
 const al=e.target.closest('.g-alca');if(!al||!e.isPrimary||e.button>0||!$('#modal.on'))return;
 if(st.fase==='abrindo'||st.fase==='fechando')return;
 const bx=$('#mbx'),y=desloc(bx).y;// pega o sheet onde ele estiver (interrompe a mola)
 dono(true);// sem a mola do movimento.css: o sheet segue o dedo 1:1
 bx.getAnimations().forEach(a=>a.cancel());bx.style.transform=y?`translateY(${y}px)`:'';
 const r=bx.getBoundingClientRect();
 sh={id:e.pointerId,y0:e.clientY-y,y,h:innerHeight-(r.top-y),alt:r.height,rastro:new Rastro()};
 sh.rastro.add(e.timeStamp,e.clientY);
 try{al.setPointerCapture(e.pointerId)}catch(_){}
 fundo(1-Math.max(0,y)/sh.h,0);e.preventDefault();
});
document.addEventListener('pointermove',e=>{
 if(!sh||e.pointerId!==sh.id)return;
 let y=e.clientY-sh.y0;if(y<0)y=-elast(-y,24);// para cima: estica com resistência
 sh.y=y;sh.rastro.add(e.timeStamp,e.clientY);
 $('#mbx').style.transform=`translateY(${y}px)`;fundo(1-Math.max(0,y)/sh.h,0);
});
function soltarSheet(e,cancelou){
 if(!sh||e.pointerId!==sh.id||!e.isTrusted)return;
 const s=sh;sh=null;const bx=$('#mbx'),v=cancelou?0:s.rastro.vel(e.timeStamp),y=s.y;
 if(!cancelou&&y>0&&(v>.5||y>s.alt*.3)){
  // arremessa: continua na velocidade do dedo até sair da tela
  if(RM()){st.direto=true;ctx.fechar();return}
  const dist=s.h-y,vv=Math.max(v,1.2),dur=clamp(dist/vv,90,260);
  const a=bx.animate([{transform:`translateY(${y}px)`},{transform:`translateY(${s.h}px)`}],{duration:dur,easing:dist/vv>260?'cubic-bezier(.3,.6,.5,1)':'linear',fill:'forwards'});
  fundo(0,dur);
  a.onfinish=()=>{st.direto=true;ctx.fechar()};
  return;
 }
 fundo(1,RM()?0:200);
 const a=voltarMola(bx,y,v,x=>`translateY(${x}px)`);
 const fim=()=>{if(!sh){fundoFim();if(st.fase==='aberto')dono(false)}};if(a)a.onfinish=fim;else fim();
}
document.addEventListener('pointerup',e=>soltarSheet(e,false));
document.addEventListener('pointercancel',e=>soltarSheet(e,true));

/* ---------- 3b. linha de série: direita conclui, esquerda apaga ---------- */
const REVELA=96;// largura do botão Apagar quando a linha fica aberta
let sw=null,aberta=null,suprimir=0;
const semMovSerie=()=>nivel('serie')==='nenhum';// marcar série nunca anima depois de soltar
const linhaSel=(ix,si)=>`#app .ex[data-ix="${ix}"] .set[data-si="${si}"]`;
function fundoLinha(row){
 let f=row.previousElementSibling;
 if(!f||!f.classList.contains('g-acao')){
  f=document.createElement('div');f.className='g-acao';f.dataset.si=row.dataset.si;
  f.innerHTML=`<span class="g-conc" aria-hidden="true">✓ Concluir</span><button class="g-apagar" data-a="rm-si" tabindex="-1" aria-label="Apagar série ${+row.dataset.si+1}">Apagar</button>`;
  row.before(f);
 }
 f.style.top=row.offsetTop+'px';f.style.height=row.offsetHeight+'px';
 return f;
}
function pintarLinha(row,x){
 row.style.transform=x?`translateX(${x}px)`:'';
 const f=row.previousElementSibling;if(!f||!f.classList.contains('g-acao'))return;
 const W=row.offsetWidth,pronto=x>0?x>W*.35:x<-W*.5;
 f.classList.toggle('g-dir',x>0);f.classList.toggle('g-esq',x<0);
 if(pronto!==f.classList.contains('g-pronto')){f.classList.toggle('g-pronto',pronto);if(pronto)vib(8)}
}
function limparLinha(row){if(!row)return;row.classList.remove('g-arrasta');row.style.transform='';const f=row.previousElementSibling;if(f&&f.classList.contains('g-acao'))f.remove()}
function fecharAberta(){
 const a=aberta;aberta=null;if(!a||!a.row.isConnected)return;
 const an=voltarMola(a.row,a.x,0,x=>`translateX(${x}px)`,semMovSerie());
 const fim=()=>{if(aberta&&aberta.row===a.row)return;limparLinha(a.row)};if(an)an.onfinish=fim;else fim();
}
document.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button>0)return;
 const row=e.target.closest('#app .ex .set[data-si]');
 if(aberta&&row!==aberta.row&&!e.target.closest('.g-acao'))fecharAberta();
 if(!row||!active())return;
 if(e.pointerType==='mouse'&&e.target.closest('input,button,select,textarea'))return;
 let base=0;const an=row.getAnimations();
 if(an.length){base=desloc(row).x;an.forEach(a=>a.cancel());row.style.transform=base?`translateX(${base}px)`:''}
 else if(aberta&&aberta.row===row)base=aberta.x;
 sw={row,id:e.pointerId,x0:e.clientX,y0:e.clientY,base,x:base,ativo:false,rastro:new Rastro()};
 sw.rastro.add(e.timeStamp,e.clientX);
},{passive:true});
document.addEventListener('pointermove',e=>{
 if(!sw||e.pointerId!==sw.id||!e.isTrusted)return;
 const dx=e.clientX-sw.x0,dy=e.clientY-sw.y0,row=sw.row;
 if(!sw.ativo){
  if(Math.hypot(dx,dy)<8)return;
  if(Math.abs(dy)>=Math.abs(dx)||!row.isConnected){sw=null;return}// rolagem vertical: o navegador cuida
  sw.ativo=true;sw.dx0=dx;
  try{row.setPointerCapture(e.pointerId)}catch(_){}
  document.dispatchEvent(new PointerEvent('pointercancel'));// para o "segurar +/−" do stepper
  cancelarAperto();// a antecipação do toque (movimento.js) volta ao tamanho sem a mola, sem salto
  if(document.activeElement&&row.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')document.activeElement.blur();
  row.classList.add('g-arrasta');fundoLinha(row);
  if(aberta&&aberta.row===row)aberta=null;
 }
 sw.rastro.add(e.timeStamp,e.clientX);
 const W=row.offsetWidth,feita=row.classList.contains('ok');
 let x=sw.base+dx-sw.dx0;
 if(x>0&&feita)x=elast(x,40);// já está feita: só estica
 else if(x>W*.8)x=W*.8+elast(x-W*.8,30);
 if(x<-W)x=-W-elast(-x-W,30);
 sw.x=x;pintarLinha(row,x);
});
function soltarLinha(e,cancelou){
 if(!sw||e.pointerId!==sw.id||!e.isTrusted)return;
 const s=sw;sw=null;if(!s.ativo)return;
 suprimir=performance.now()+450;// o toque que virou arrasto não vale como clique no ✓ / stepper
 const row=s.row,W=row.offsetWidth,v=cancelou?0:s.rastro.vel(e.timeStamp),x=s.x,feita=row.classList.contains('ok');
 if(!cancelou&&x>0&&!feita&&(x>W*.35||(v>.5&&x>16)))return concluirLinha(row,x);
 if(!cancelou&&x<0&&(x<-W*.5||(v<-.5&&x<-16&&s.base===0)))return apagarLinha(row,x,v);
 if(!cancelou&&x<-REVELA*.6&&v<=.3){// fica aberta mostrando Apagar
  const an=semMovSerie()?null:row.animate([{transform:`translateX(${x}px)`},{transform:`translateX(${-REVELA}px)`}],{duration:180,easing:'cubic-bezier(.2,.8,.2,1)'});
  row.style.transform=`translateX(${-REVELA}px)`;aberta={row,x:-REVELA};
  const f=row.previousElementSibling;f&&f.querySelector('.g-apagar')?.removeAttribute('tabindex');
  pintarLinha(row,-REVELA);return;
 }
 const an=voltarMola(row,x,v,y=>`translateX(${y}px)`,semMovSerie());
 const fim=()=>limparLinha(row);if(an)an.onfinish=()=>{if(!sw||sw.row!==row)fim()};else fim();
}
document.addEventListener('pointerup',e=>soltarLinha(e,false));
document.addEventListener('pointercancel',e=>soltarLinha(e,true));
addEventListener('click',e=>{if(e.isTrusted&&performance.now()<suprimir&&e.target.closest('.set')){e.stopPropagation();e.preventDefault();suprimir=0}},true);
const ixsi=row=>({ix:+row.closest('[data-ix]').dataset.ix,si:+row.dataset.si});
function concluirLinha(row,x){
 const{ix,si}=ixsi(row),ck=row.querySelector('[data-a=check]');
 vib(15);ck.click();// mesma ação do ✓ (valida carga/reps, inicia o descanso, salva)
 if(row.isConnected){// não concluiu (faltou carga): volta e o campo já está em foco
  const an=voltarMola(row,x,0,y=>`translateX(${y}px)`,semMovSerie());const fim=()=>limparLinha(row);if(an)an.onfinish=fim;else fim();return;
 }
 const nova=$(linhaSel(ix,si));if(nova)voltarMola(nova,x,0,y=>`translateX(${y}px)`,semMovSerie());
}
function apagarLinha(row,x,v){
 const{ix,si}=ixsi(row),card=row.closest('.ex'),W=row.offsetWidth;
 // onde estava cada coisa abaixo, para deslizar até o lugar novo
 const antes=[];
 card.querySelectorAll('.set[data-si]').forEach(r=>{const k=+r.dataset.si;if(k>si)antes.push([linhaSel(ix,k-1),r.getBoundingClientRect().top])});
 document.querySelectorAll('#app > .card').forEach((c,i)=>{if(c.compareDocumentPosition(card)&Node.DOCUMENT_POSITION_PRECEDING)antes.push([`#app > .card:nth-child(${i+1})`,c.getBoundingClientRect().top])});
 const agir=()=>{
  const f=row.previousElementSibling,b=f&&f.querySelector('.g-apagar');
  if(b)b.click();
  if(row.isConnected){// não apagou (mínimo de 1 série)
   const an=voltarMola(row,desloc(row).x||x,0,y=>`translateX(${y}px)`,semMovSerie());const fim=()=>limparLinha(row);if(an)an.onfinish=fim;else fim();return;
  }
  if(semMovSerie())return;
  antes.forEach(([sel,top])=>{const el=$(sel);if(!el)return;const dy=top-el.getBoundingClientRect().top;if(Math.abs(dy)>.5)voltarMola(el,dy,0,y=>`translateY(${y}px)`)});
 };
 vib(15);
 if(semMovSerie()){agir();return}
 const dist=W+24+x,vv=Math.max(-v,1.4);
 const a=row.animate([{transform:`translateX(${x}px)`},{transform:`translateX(${-W-24}px)`}],{duration:clamp(dist/vv,90,200),easing:'cubic-bezier(.3,.6,.5,1)',fill:'forwards'});
 a.onfinish=agir;
}
let active=()=>!!$('#app .bar');

/* ---------- 4. elástico nos scrollers internos ---------- */
const RB='.chips,.week,#mbx';
let rb=null;
function aplicarRb(sc,eixo,off){sc.classList.add('g-rb');sc.style.setProperty('--g-rb',off.toFixed(1)+'px');sc.dataset.gRb=eixo}
function soltarRb(){
 const r=rb;rb=null;if(!r||!r.off)return;
 const sc=r.sc,eixo=r.eixo,off=r.off;
 sc.classList.remove('g-rb');sc.style.removeProperty('--g-rb');
 [...sc.children].filter(c=>!c.classList.contains('g-alca')).forEach(c=>voltarMola(c,off,0,x=>eixo==='x'?`translateX(${x}px)`:`translateY(${x}px)`));
}
if(!IOS){
 document.addEventListener('touchstart',e=>{
  if(rb)soltarRb();
  if(e.touches.length!==1||RM())return;
  const sc=e.target.closest(RB);if(!sc||e.target.closest('.g-alca, .set'))return;
  const t=e.touches[0];[...sc.children].forEach(c=>c.getAnimations().forEach(a=>a.cancel()));
  rb={sc,x0:t.clientX,y0:t.clientY,eixo:null,borda:null,p0:0,ult:0,off:0};
 },{passive:true});
 document.addEventListener('touchmove',e=>{
  if(!rb)return;if(e.touches.length!==1){soltarRb();return}
  const t=e.touches[0],sc=rb.sc;
  if(!rb.eixo){
   const dx=t.clientX-rb.x0,dy=t.clientY-rb.y0;if(Math.hypot(dx,dy)<8)return;
   rb.eixo=Math.abs(dx)>Math.abs(dy)?'x':'y';
   if((rb.eixo==='x')!==(sc.id!=='mbx')){rb=null;return}
   rb.ult=rb.eixo==='x'?rb.x0:rb.y0;
  }
  const p=rb.eixo==='x'?t.clientX:t.clientY;
  const pos=rb.eixo==='x'?sc.scrollLeft:sc.scrollTop,max=rb.eixo==='x'?sc.scrollWidth-sc.clientWidth:sc.scrollHeight-sc.clientHeight;
  if(!rb.borda){
   if(pos<=0&&p>rb.ult){rb.borda='ini';rb.p0=rb.ult}
   else if(pos>=max-1&&p<rb.ult){rb.borda='fim';rb.p0=rb.ult}
  }
  if(rb.borda){
   const d=p-rb.p0;
   if((rb.borda==='ini'&&d<=0)||(rb.borda==='fim'&&d>=0)){rb.borda=null;rb.off=0;sc.classList.remove('g-rb')}
   else{rb.off=Math.sign(d)*elast(Math.abs(d),72);aplicarRb(sc,rb.eixo,rb.off)}
  }
  rb.ult=p;
 },{passive:true});
 document.addEventListener('touchend',e=>{if(rb&&!e.touches.length)soltarRb()},{passive:true});
 document.addEventListener('touchcancel',()=>soltarRb(),{passive:true});
}

/* ---------- 5. carrosséis com encaixe ---------- */
// encaixe vertical da tela de treino só durante a rolagem com o dedo
let dedo=false,snapT=0;
const snapFim=()=>{clearTimeout(snapT);snapT=setTimeout(()=>{if(!dedo)document.documentElement.classList.remove('g-snap')},260)};
// o fim do toque vai para o alvo do touchstart; se ele saiu do DOM (a série concluída pelo swipe é redesenhada),
// o touchend não chega no document — escuta também no próprio alvo, senão o encaixe ficaria ligado para sempre
const fimDedo=e=>{if(!e.touches.length){dedo=false;snapFim()}};
document.addEventListener('touchstart',e=>{dedo=true;const t=e.target;if(t&&t.addEventListener){t.addEventListener('touchend',fimDedo,{once:true,passive:true});t.addEventListener('touchcancel',fimDedo,{once:true,passive:true})}},{passive:true,capture:true});
document.addEventListener('touchend',e=>{if(!e.touches.length){dedo=false;snapFim()}},{passive:true,capture:true});
document.addEventListener('touchcancel',()=>{dedo=false;snapFim()},{passive:true,capture:true});
addEventListener('scroll',()=>{if(dedo&&!document.documentElement.classList.contains('g-snap')&&$('#app .bar'))document.documentElement.classList.add('g-snap');if(!dedo)snapFim()},{passive:true});

const SETA=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d<0?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}"/></svg>`;
function centralizar(sc,el){if(el)sc.scrollLeft=el.offsetLeft-(sc.clientWidth-el.offsetWidth)/2}
function atualizarCar(w){
 const sc=w.querySelector('.g-sc');if(!sc)return;
 const max=sc.scrollWidth-sc.clientWidth,x=sc.scrollLeft;
 w.classList.toggle('g-rola',max>2);w.classList.toggle('g-ini',x<=2);w.classList.toggle('g-fim',x>=max-2);
 w.querySelector('.g-esq').hidden=!(max>2&&x>2);w.querySelector('.g-dir').hidden=!(max>2&&x<max-2);// sem faixa rolável, nada de seta
 const tr=w.querySelector('.g-trilho'),i=tr&&tr.firstElementChild;
 if(i&&max>2){const tw=tr.clientWidth,r=sc.clientWidth/sc.scrollWidth;i.style.transform=`translateX(${x/sc.scrollWidth*tw}px) scaleX(${r})`}
}
function carrossel(sc,rotulo){
 if(sc.closest('.g-car'))return;
 const w=document.createElement('div');w.className='g-car';
 if(sc.style.marginTop){w.style.marginTop=sc.style.marginTop;sc.style.marginTop=''}
 sc.before(w);w.append(sc);sc.classList.add('g-sc');
 w.insertAdjacentHTML('beforeend',`<button type="button" class="g-seta g-esq" data-g-seta="-1" tabindex="-1" aria-hidden="true">${SETA(-1)}</button><button type="button" class="g-seta g-dir" data-g-seta="1" tabindex="-1" aria-hidden="true">${SETA(1)}</button><div class="g-trilho" aria-hidden="true"><i></i></div>`);
 if(rotulo){sc.tabIndex=0;sc.setAttribute('role','group');sc.setAttribute('aria-label',rotulo)}
 let raf=0;sc.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;atualizarCar(w)})},{passive:true});
 centralizar(sc,sc.querySelector('.td, .on'));
 atualizarCar(w);
}
const passo=sc=>{const f=sc.firstElementChild;return f?f.offsetWidth+8:120};
function rolar(sc,d,pagina){sc.scrollBy({left:d*(pagina?Math.max(passo(sc),sc.clientWidth*.75):passo(sc)),behavior:RM()?'auto':'smooth'})}
function realcar(){
 document.querySelectorAll('#app .week').forEach(sc=>carrossel(sc,'Dias da semana'));
 document.querySelectorAll('#app .chips').forEach(sc=>carrossel(sc,null));
}
document.addEventListener('click',e=>{
 const s=e.target.closest('[data-g-seta]');
 if(s){const sc=s.closest('.g-car').querySelector('.g-sc');rolar(sc,+s.dataset.gSeta,true);return}
});
document.addEventListener('keydown',e=>{
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'&&e.key!=='Home'&&e.key!=='End')return;
 const sc=e.target.closest&&e.target.closest('.g-sc');if(!sc)return;
 const d=e.key==='ArrowLeft'||e.key==='Home'?-1:1;
 if(e.target===sc){e.preventDefault();if(e.key==='Home'||e.key==='End')sc.scrollTo({left:d<0?0:sc.scrollWidth,behavior:RM()?'auto':'smooth'});else rolar(sc,d,false);return}
 if(e.target.tagName==='BUTTON'){// chips: setas andam entre os botões
  const bs=[...sc.querySelectorAll('button')],i=bs.indexOf(e.target);
  const j=e.key==='Home'?0:e.key==='End'?bs.length-1:clamp(i+d,0,bs.length-1);
  if(j!==i){e.preventDefault();bs[j].focus();bs[j].scrollIntoView({block:'nearest',inline:'nearest',behavior:RM()?'auto':'smooth'})}
 }
});

/* ---------- ligação ---------- */
let ligado=false;
export function ligarGestos(c){
 ctx=c||ctx;if(ligado)return;ligado=true;
 const app=$('#app'),bx=$('#mbx');
 if(app)new MutationObserver(realcar).observe(app,{childList:true});
 if(bx)new MutationObserver(garantirAlca).observe(bx,{childList:true});
 addEventListener('resize',()=>document.querySelectorAll('.g-car').forEach(atualizarCar));
 realcar();garantirAlca();
}
export const G={abrir,fechar,metamorfose};
