// Gestos e transições (js/gestos.js) num celular simulado (390px, toque):
// card que cresce até o detalhe (View Transitions e FLIP), volta ao card com o foco, interrupção,
// sheet arremessado pela alça, swipe na série (conclui / apaga com Desfazer), rolagem vertical com o dedo,
// elástico, carrossel da semana e movimento reduzido. Uso: node tests/gestos.cjs
// Quadros intermediários ficam em $QUADROS (padrão: pasta temporária do sistema).
const {chromium}=require('playwright');
const fs=require('fs'),os=require('os'),path=require('path');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
const espera=ms=>new Promise(r=>setTimeout(r,ms));
const QUADROS=process.env.QUADROS||path.join(os.tmpdir(),'ficha-gestos-quadros');fs.mkdirSync(QUADROS,{recursive:true});
const perto=(a,b,tol=3)=>Math.abs(a-b)<=tol;

// Espião da View Transition: conta as transições e, com __pausar, congela no primeiro quadro.
const ESPIAO=()=>{const o=Document.prototype.startViewTransition;if(!o)return;
  Document.prototype.startViewTransition=function(cb){const vt=o.call(this,cb);window.__vts=(window.__vts||0)+1;
    if(window.__pausar){window.__pausar=false;vt.ready.then(()=>{const as=document.getAnimations().filter(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition'));as.forEach(a=>{a.pause();a.currentTime=0});window.__as=as;window.__pausado=true})}
    return vt}};
// lê o grupo g-card congelado: retângulo de partida (primeiro keyframe) e o estado num tempo t
const LER_GRUPO=t=>{const g=window.__as.find(a=>a.effect.pseudoElement==='::view-transition-group(g-card)');if(!g)return null;
  window.__as.forEach(a=>a.currentTime=Math.min(t,a.effect.getComputedTiming().endTime));
  const k=g.effect.getKeyframes()[0],m=new DOMMatrix(k.transform),cs=getComputedStyle(document.documentElement,'::view-transition-group(g-card)'),mc=new DOMMatrix(cs.transform);
  return{x0:m.m41,y0:m.m42,w0:parseFloat(k.width),h0:parseFloat(k.height),x:mc.m41,y:mc.m42,w:parseFloat(cs.width),h:parseFloat(cs.height),dur:g.effect.getComputedTiming().endTime}};

(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const erros=[];
  const novo=async(op={})=>{
    const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,...op});
    await ctx.route(u=>!u.href.startsWith(srv.url),r=>r.fulfill({status:200,body:''}));
    await ctx.addInitScript(ESPIAO);if(op.semVT)await ctx.addInitScript(()=>{delete Document.prototype.startViewTransition});
    await require('./perfil.cjs')(ctx);const p=await ctx.newPage();
    p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
    const cdp=await ctx.newCDPSession(p);
    const toque=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:Math.round(x),y:Math.round(y)}]});
    // arrasta com o dedo de (x0,y0) a (x1,y1) em n passos de ms cada; depois espera `pausa` antes de soltar
    p.arrastar=async(x0,y0,x1,y1,n=8,ms=8,pausa=0,durante)=>{await toque('touchStart',x0,y0);
      for(let i=1;i<=n;i++){await espera(ms);await toque('touchMove',x0+(x1-x0)*i/n,y0+(y1-y0)*i/n)}
      if(durante)await durante();if(pausa)await espera(pausa);await toque('touchEnd')};
    p.toque=toque;
    p.ate=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:3000}).then(()=>true,()=>false);
    // rolagem parada antes de medir: o ✓ anterior pode ter disparado uma rolagem suave até a próxima série
    const parado=()=>p.evaluate(()=>new Promise(r=>{let y=scrollY,n=0,k=0;const f=()=>{if(scrollY===y)n++;else{n=0;y=scrollY}if(n>=6||++k>120)return r();requestAnimationFrame(f)};requestAnimationFrame(f)}));
    p.centro=async sel=>{await parado();await p.evaluate(s=>{const e=document.querySelector(s);if(e){const r=e.getBoundingClientRect();if(r.top<120||r.bottom>innerHeight-260)scrollBy({top:r.top-innerHeight/2+r.height/2,behavior:'instant'})}},sel);await espera(150);await parado();const r=await p.locator(sel).first().boundingBox();return[r.x+r.width/2,r.y+r.height/2,r]};
    return{ctx,p};
  };
  try{
    // ===== 1. Biblioteca: o card cresce até virar o detalhe (View Transitions) =====
    console.log('Elemento compartilhado (View Transitions)');
    let {ctx,p}=await novo();
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector('.lib button[data-e=remada-baixa]');
    const card='.lib button[data-e=remada-baixa]';
    await p.locator(card).scrollIntoViewIfNeeded();
    const rc=await p.evaluate(s=>document.querySelector(s).getBoundingClientRect().toJSON(),card);
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false});
    await p.tap(card);
    ok(await p.ate(()=>window.__pausado),'tocar no card inicia uma View Transition');
    const q0=await p.evaluate(LER_GRUPO,0);
    ok(q0&&perto(q0.x0,rc.x)&&perto(q0.y0,rc.y)&&perto(q0.w0,rc.width)&&perto(q0.h0,rc.height),`primeiro quadro parte do retângulo do card (${q0&&[q0.x0,q0.y0,q0.w0,q0.h0].map(Math.round)} ≈ ${[rc.x,rc.y,rc.width,rc.height].map(Math.round)})`);
    ok(perto(q0.dur,320,1),'abertura dura ~320 ms ('+Math.round(q0.dur)+' ms)');
    await p.screenshot({path:path.join(QUADROS,'abrir-0.png')});
    const q1=await p.evaluate(LER_GRUPO,110);await p.screenshot({path:path.join(QUADROS,'abrir-110.png')});
    const bx=await p.evaluate(()=>document.querySelector('#mbx').getBoundingClientRect().toJSON());
    ok(q1.w>rc.width+5&&q1.h>rc.height+5&&q1.h<bx.height+40,`no meio, o card está crescendo (${Math.round(q1.w)}×${Math.round(q1.h)})`);
    ok(await p.evaluate(()=>!!window.__as.find(a=>a.effect.pseudoElement==='::view-transition-group(g-mid)')&&!!window.__as.find(a=>a.effect.pseudoElement==='::view-transition-group(g-tt)')),'miniatura e título viajam junto (g-mid, g-tt)');
    await p.evaluate(()=>window.__as.forEach(a=>a.play()));
    ok(await p.ate(()=>document.querySelector('#modal.on')&&document.querySelector('#mbx').contains(document.activeElement)&&!document.getAnimations().some(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition'))),'detalhe aberto e o foco vai para o modal');
    ok(await p.evaluate(()=>!document.querySelector('[style*="view-transition-name"]')),'nomes de transição limpos depois');
    // fechar: encolhe de volta ao card de origem e devolve o foco
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false});
    await p.tap('#mbx [data-a=m-x]');
    ok(await p.ate(()=>window.__pausado),'fechar também é uma transição');
    const qf=await p.evaluate(LER_GRUPO,1e4);
    ok(qf&&perto(qf.x,rc.x)&&perto(qf.y,rc.y)&&perto(qf.w,rc.width)&&perto(qf.h,rc.height),'ao fechar, termina exatamente no card de origem');
    ok(perto(qf.dur,220,1),'fechar dura ~220 ms');
    await p.evaluate(LER_GRUPO,110);await p.screenshot({path:path.join(QUADROS,'fechar-110.png')});
    await p.evaluate(()=>window.__as.forEach(a=>a.play()));
    ok(await p.ate(()=>!document.querySelector('#modal.on')&&document.activeElement.dataset.e==='remada-baixa'),'modal fechado e foco de volta no card');

    // interrompível: Esc no meio da abertura volta suave para o card
    await p.tap(card);await espera(120);
    ok(await p.evaluate(()=>document.getAnimations().some(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition')&&a.playState==='running')),'abertura em andamento');
    await p.keyboard.press('Escape');
    ok(await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const as=document.getAnimations().filter(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition'));r(as.length>0&&as.every(a=>a.playbackRate<0))})))),'Esc no meio da abertura reverte a mesma animação');
    await p.screenshot({path:path.join(QUADROS,'interrompido.png')});
    ok(await p.ate(()=>!document.querySelector('#modal.on')&&document.activeElement.dataset.e==='remada-baixa'),'interrompido: fecha e devolve o foco ao card');

    // ===== 2. Sheet: arrastar pela alça =====
    console.log('Arremesso do sheet');
    await p.tap(card);await p.ate(()=>document.querySelector('#modal.on')&&!document.getAnimations().some(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition')));
    let [ax,ay]=await p.centro('#mbx .g-alca');
    const alca=await p.locator('#mbx .g-alca').boundingBox();
    ok(alca.height>=44&&alca.width>=44,'alça com alvo ≥ 44px');
    let meio=null;
    await p.arrastar(ax,ay,ax,ay+50,10,40,120,async()=>{await espera(60);meio=await p.evaluate(()=>new DOMMatrix(getComputedStyle(document.querySelector('#mbx')).transform).m42)});
    ok(perto(meio,50,2),'o sheet segue o dedo 1:1 ('+Math.round(meio)+'px)');
    await espera(600);
    ok(await p.evaluate(()=>document.querySelector('#modal.on')&&getComputedStyle(document.querySelector('#mbx')).transform==='none'),'arrasto curto e devagar: volta com mola');
    await p.arrastar(ax,ay,ax,ay+110,4,0);
    ok(await p.ate(()=>!document.querySelector('#modal.on')),'arremesso rápido para baixo fecha');
    ok(await p.evaluate(()=>getComputedStyle(document.querySelector('#mbx')).transform==='none'&&!document.querySelector('#modal.g-arr')),'sheet limpo depois de fechar');
    // elástico: puxar a lista do modal para baixo no topo estica e volta
    await espera(400);// toque logo depois de um arremesso só para o fling (comportamento do Chrome)
    await p.tap(card);await p.ate(()=>document.querySelector('#modal.on')&&!document.getAnimations().some(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition')));
    const [lx,ly]=await p.centro('#mbx .mid-cr');let est=0;
    await p.arrastar(lx,ly,lx,ly+120,8,16,0,async()=>{await espera(60);est=await p.evaluate(()=>new DOMMatrix(getComputedStyle(document.querySelector('#mid')).transform).m42)});
    ok(est>10&&est<72,'no topo da lista, puxar estica com resistência ('+Math.round(est)+'px para 120px de dedo)');
    await espera(500);
    ok(await p.evaluate(()=>getComputedStyle(document.querySelector('#mid')).transform==='none'),'solta e volta para o lugar');
    await p.keyboard.press('Escape');await p.ate(()=>!document.querySelector('#modal.on'));

    // ===== 3. Metamorfose e swipe nas séries =====
    console.log('Metamorfose e swipe na série');
    await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('[data-a=trocar]');
    await p.tap('[data-a=trocar]');await p.tap('[data-a=pick][data-p=A]');await p.ate(()=>!document.querySelector('#modal.on'));
    const rh=await p.evaluate(()=>document.querySelector('.hero').getBoundingClientRect().toJSON());
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false});
    await p.tap('[data-a=start]');
    ok(await p.ate(()=>window.__pausado),'"Começar treino" vira uma transição');
    const qm=await p.evaluate(LER_GRUPO,0);
    ok(qm&&perto(qm.x0,rh.x)&&perto(qm.y0,rh.y)&&perto(qm.w0,rh.width),'o card laranja é o ponto de partida da barra do treino');
    ok(await p.evaluate(()=>!!window.__as.find(a=>a.effect.pseudoElement==='::view-transition-group(g-cta)')),'o botão fixo vira a barra de ação');
    await p.evaluate(LER_GRUPO,120);await p.screenshot({path:path.join(QUADROS,'metamorfose-120.png')});
    await p.evaluate(()=>window.__as.forEach(a=>a.play()));
    await p.waitForSelector('#w-0-0');await p.ate(()=>!document.getAnimations().some(a=>String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition')));
    const linha=(ix,si)=>`.ex[data-ix="${ix}"] .set[data-si="${si}"]`;
    // direita conclui (igual ao ✓)
    await p.fill('#w-0-0','60');await p.fill('#r-0-0','10');await p.evaluate(()=>document.activeElement.blur());
    let [rx,ry,rr]=await p.centro(linha(0,0)+' .n');
    let seg=0;
    await p.arrastar(rx,ry,rx+160,ry,16,12,0,async()=>{await espera(60);seg=await p.evaluate(s=>new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).m41,linha(0,0))});
    ok(seg>=148&&seg<=160,'a linha segue o dedo 1:1 depois de decidir a direção ('+Math.round(seg)+'px)');
    ok(await p.ate(s=>document.querySelector(s+'.ok'),linha(0,0)),'swipe à direita conclui a série');
    ok(await p.evaluate(()=>document.querySelector('#rest.on')!=null),'…e inicia o descanso, como o ✓');
    // arremesso curto e rápido também conclui
    [rx,ry]=await p.centro(linha(0,1)+' .n');
    await p.arrastar(rx,ry,rx+50,ry,3,0);
    ok(await p.ate(s=>document.querySelector(s+'.ok'),linha(0,1)),'arremesso rápido conclui mesmo com arrasto curto (50px, bem menos que 35% da linha)');
    // esquerda apaga, com Desfazer
    const n0=await p.locator('.ex[data-ix="1"] .set[data-si]').count();
    [rx,ry]=await p.centro(linha(1,n0-1)+' .n');
    await p.arrastar(rx+200,ry,rx+140,ry,3,0);
    ok(await p.ate(n=>document.querySelectorAll('.ex[data-ix="1"] .set[data-si]').length===n-1,n0),'arremesso à esquerda apaga a série');
    ok(/apagada/.test(await p.textContent('#toast'))&&await p.locator('#toast [data-a=undo]').isVisible(),'aviso com Desfazer');
    await espera(400);await p.tap('#toast [data-a=undo]');
    ok(await p.ate(n=>document.querySelectorAll('.ex[data-ix="1"] .set[data-si]').length===n,n0),'Desfazer devolve a série');
    // arrasto devagar até a metade: fica aberta mostrando "Apagar"
    [rx,ry]=await p.centro(linha(1,0)+' .n');
    await p.arrastar(rx+200,ry,rx+90,ry,11,40,120);
    ok(await p.ate(s=>{const r=document.querySelector(s);return r&&Math.round(new DOMMatrix(getComputedStyle(r).transform).m41)===-96},linha(1,0)),'arrasto devagar deixa a linha aberta com "Apagar"');
    const ap=await p.locator('.ex[data-ix="1"] .g-apagar').boundingBox();ok(ap.width>=44&&ap.height>=44,'botão Apagar com alvo ≥ 44px');
    await p.tap('.ex[data-ix="1"] .g-apagar');
    ok(await p.ate(n=>document.querySelectorAll('.ex[data-ix="1"] .set[data-si]').length===n-1,n0),'tocar em Apagar apaga a série');
    await p.tap('#toast [data-a=undo]');await p.ate(n=>document.querySelectorAll('.ex[data-ix="1"] .set[data-si]').length===n,n0);
    // rolagem vertical da página com o dedo começando numa série
    await p.evaluate(()=>scrollTo(0,0));await espera(100);
    const antes=await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('ficha.ativo')).items.map(i=>i.sets.map(t=>t.done))));
    [rx,ry]=await p.centro(linha(1,1)+' .pv');
    await p.arrastar(rx,ry,rx+6,ry-320,12,16,60);
    await espera(400);
    const sy=await p.evaluate(()=>scrollY);
    ok(sy>150,'rolagem vertical com o dedo sobre a série continua funcionando (rolou '+Math.round(sy)+'px)');
    ok(await p.evaluate(()=>!document.querySelector('.set.g-arrasta')&&!document.querySelector('.g-acao')),'…sem arrastar a linha');
    await espera(300);
    ok(await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('ficha.ativo')).items.map(i=>i.sets.map(t=>t.done))))===antes,'…e sem concluir nem apagar nada');
    await ctx.close();

    // ===== 4. FLIP (navegador sem View Transitions, ex.: Safari antigo) =====
    console.log('FLIP (sem View Transitions)');
    ({ctx,p}=await novo({semVT:true}));
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector(card);await p.locator(card).scrollIntoViewIfNeeded();
    const rc2=await p.evaluate(s=>document.querySelector(s).getBoundingClientRect().toJSON(),card);
    await p.tap(card);
    const f0=await p.evaluate(()=>{const a=document.querySelector('#mbx').getAnimations();a.forEach(x=>{x.pause();x.currentTime=0});return{n:a.length,r:document.querySelector('#mbx').getBoundingClientRect().toJSON()}});
    ok(f0.n>0&&perto(f0.r.x,rc2.x)&&perto(f0.r.y,rc2.y)&&perto(f0.r.width,rc2.width)&&perto(f0.r.height,rc2.height),'FLIP: primeiro quadro do sheet é o retângulo do card');
    await p.evaluate(()=>[document.querySelector('#mbx'),...document.querySelector('#mbx').children].forEach(e=>e.getAnimations().forEach(x=>x.currentTime=110)));
    await p.screenshot({path:path.join(QUADROS,'flip-110.png')});
    await p.evaluate(()=>[document.querySelector('#mbx'),...document.querySelector('#mbx').children].forEach(e=>e.getAnimations().forEach(x=>x.play())));
    await espera(60);await p.keyboard.press('Escape');
    ok(await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const as=document.querySelector('#mbx').getAnimations();r(as.length>0&&as.every(a=>a.playbackRate<0))})))),'FLIP: Esc no meio da abertura reverte');
    ok(await p.ate(()=>!document.querySelector('#modal.on')&&document.activeElement.dataset.e==='remada-baixa'),'FLIP: fecha e devolve o foco ao card');
    await p.tap(card);await p.ate(()=>!document.querySelector('#mbx').getAnimations().length);
    await p.tap('#mbx [data-a=m-x]');
    const ff=await p.evaluate(()=>{const a=document.querySelector('#mbx').getAnimations()[0];if(!a)return null;a.pause();a.currentTime=a.effect.getComputedTiming().endTime-0.01;return document.querySelector('#mbx').getBoundingClientRect().toJSON()});
    ok(ff&&perto(ff.x,rc2.x,4)&&perto(ff.y,rc2.y,4)&&perto(ff.width,rc2.width,4),'FLIP: ao fechar, encolhe até o card');
    await p.evaluate(()=>document.querySelector('#mbx').getAnimations().forEach(a=>a.play()));
    ok(await p.ate(()=>!document.querySelector('#modal.on')&&document.activeElement.dataset.e==='remada-baixa'),'FLIP: fechado com foco no card');
    await ctx.close();

    // ===== 5. Movimento reduzido: troca com fade curto, gestos continuam =====
    console.log('Movimento reduzido');
    ({ctx,p}=await novo({reducedMotion:'reduce'}));
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector(card);
    await p.tap(card);await p.waitForSelector('#modal.on');
    const durs=await p.evaluate(()=>document.getAnimations().map(a=>a.effect.getComputedTiming().endTime));
    ok(!(await p.evaluate(()=>window.__vts))&&durs.every(d=>d<=150),'sem crescer: só um fade curto ('+(durs.map(Math.round).join(', ')||'nenhuma')+' ms)');
    [ax,ay]=await p.centro('#mbx .g-alca');
    await p.arrastar(ax,ay,ax,ay+110,4,0);
    ok(await p.ate(()=>!document.querySelector('#modal.on')),'sheet arrastado rápido fecha (sem animação de arremesso)');
    ok(await p.evaluate(()=>document.getAnimations().every(a=>a.effect.getComputedTiming().endTime<=150)),'nenhuma animação longa');
    await ctx.close();

    // ===== 6. Carrossel da semana em tela estreita (360px) =====
    console.log('Carrossel com encaixe');
    ({ctx,p}=await novo({viewport:{width:360,height:740}}));
    await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('.week');
    const wk=await p.evaluate(()=>{const w=document.querySelector('.week');return{rola:w.scrollWidth>w.clientWidth,snap:getComputedStyle(w).scrollSnapType,td:(()=>{const t=w.querySelector('.td').getBoundingClientRect(),r=w.getBoundingClientRect();return t.left>=r.left-1&&t.right<=r.right+1})()}});
    ok(wk.rola&&/x/.test(wk.snap)&&wk.td,'semana rola com encaixe e mostra o dia de hoje ('+wk.snap+')');
    const seta=await p.locator('.g-seta:not([hidden])').first();
    ok((await seta.boundingBox()).width>=44,'seta do carrossel com 44px');
    const x0=await p.evaluate(()=>document.querySelector('.week').scrollLeft);
    await seta.click();await espera(500);
    ok(await p.evaluate(x0=>document.querySelector('.week').scrollLeft!==x0,x0),'seta rola a faixa');
    await p.focus('.week');const x1=await p.evaluate(()=>document.querySelector('.week').scrollLeft);
    await p.keyboard.press(x1>0?'ArrowLeft':'ArrowRight');await espera(500);
    ok(await p.evaluate(x1=>document.querySelector('.week').scrollLeft!==x1,x1),'teclado (setas) rola a faixa');
    ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=360,'sem rolagem horizontal da página');
    await ctx.close();

    // ===== 7. Convivência com o movimento.js (PR #7): nunca duas animações no mesmo elemento =====
    console.log('Convivência com o sistema de movimento');
    ({ctx,p}=await novo());
    const VT=`String(a.effect&&a.effect.pseudoElement||'').startsWith('::view-transition')`;
    // animações vivas (exceto as da View Transition) num elemento: [{tipo, prop}]
    const vivas=sel=>p.evaluate(([sel,VT])=>{const el=document.querySelector(sel);if(!el)return null;const f=new Function('a','return '+VT);
      return el.getAnimations().filter(a=>!f(a)&&a.playState==='running').map(a=>({tipo:a.constructor.name,prop:a.transitionProperty||a.id||''}))},[sel,VT]);
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector(card);await p.locator(card).scrollIntoViewIfNeeded();await espera(400);
    // (a) com card de origem: cresce pela View Transition; do movimento.css só o fundo desfocado
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false});
    await p.tap(card);await p.ate(()=>window.__pausado);
    let a0=await vivas('#mbx');
    ok(await p.evaluate(()=>document.querySelector('#modal').classList.contains('g-dono'))&&a0.length===0,'abrir pelo card: a janela não tem a mola do movimento.css por cima ('+JSON.stringify(a0)+')');
    const fundoAbre=await p.evaluate(()=>{const m=document.querySelector('#modal'),cs=getComputedStyle(m,'::before');return{bf:cs.backdropFilter,tr:m.getAnimations({subtree:true}).some(a=>a.transitionProperty==='opacity'&&a.effect.pseudoElement==='::before')}});
    ok(/blur/.test(fundoAbre.bf)&&fundoAbre.tr,'…e o fundo desfocado esmaece junto ('+fundoAbre.bf+')');
    await p.screenshot({path:path.join(QUADROS,'conv-abrir-0.png')});
    await p.evaluate(LER_GRUPO,150);await p.screenshot({path:path.join(QUADROS,'conv-abrir-150.png')});
    await p.evaluate(()=>window.__as.forEach(a=>a.play()));
    ok(await p.ate(()=>document.querySelector('#modal.on')&&!document.querySelector('#modal.g-dono')&&!document.documentElement.classList.contains('g-trans')),'depois de aberto, o sheet volta para o movimento.css (sem g-dono / g-trans)');
    // arrastar: o fundo desfocado acompanha o dedo
    [ax,ay]=await p.centro('#mbx .g-alca');let fd=null;
    await p.arrastar(ax,ay,ax,ay+120,10,30,150,async()=>{await espera(50);fd=await p.evaluate(()=>({op:+getComputedStyle(document.querySelector('#modal'),'::before').opacity,dono:document.querySelector('#modal').classList.contains('g-dono'),tr:document.querySelector('#mbx').getAnimations().filter(a=>a instanceof CSSTransition).length,y:new DOMMatrix(getComputedStyle(document.querySelector('#mbx')).transform).m42}))});
    ok(fd&&fd.op<0.95&&fd.op>0.5&&fd.dono&&fd.tr===0&&perto(fd.y,120,3),`arrastando: o sheet segue o dedo (${Math.round(fd.y)}px, sem mola por cima) e o fundo clareia junto (opacidade ${fd.op.toFixed(2)})`);
    await espera(600);
    ok(await p.evaluate(()=>document.querySelector('#modal.on')&&+getComputedStyle(document.querySelector('#modal'),'::before').opacity>0.99&&!document.querySelector('#modal.g-dono')),'solto devagar: volta, o fundo escurece de novo e a mola do movimento.css é devolvida');
    // fechar com card: encolhe pela View Transition; a janela some na hora, só o fundo esmaece
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false});
    await p.tap('#mbx [data-a=m-x]');await p.ate(()=>window.__pausado);
    const fe=await p.evaluate(()=>({dono:document.querySelector('#modal').classList.contains('g-dono'),op:getComputedStyle(document.querySelector('#mbx')).opacity,tr:document.querySelector('#mbx').getAnimations().filter(a=>a instanceof CSSTransition).length}));
    ok(fe.dono&&fe.op==='0'&&fe.tr===0,'fechar pelo card: só a View Transition anima a janela (a cópia viva some na hora, sem a mola de saída)');
    await p.evaluate(LER_GRUPO,110);await p.screenshot({path:path.join(QUADROS,'conv-fechar-110.png')});
    await p.evaluate(()=>window.__as.forEach(a=>a.play()));
    ok(await p.ate(()=>!document.querySelector('#modal.on')&&document.activeElement.dataset.e==='remada-baixa'),'fechado, foco de volta no card');
    ok(await p.ate(()=>!document.querySelector('#modal.g-dono')),'g-dono solto depois que o modal some');
    // (a) sem card de origem: a mola do movimento.css
    await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('[data-a=trocar]');
    await p.tap('[data-a=trocar]');await espera(40);
    a0=await vivas('#mbx');
    ok(!(await p.evaluate(()=>document.querySelector('#modal').classList.contains('g-dono')))&&a0.some(x=>x.prop==='transform'),'sem card de origem (escolher treino): entra com a mola do movimento.css ('+a0.map(x=>x.prop).join(',')+')');
    await p.tap('[data-a=pick][data-p=A]');await p.ate(()=>!document.querySelector('#modal.on'));await espera(300);
    // (b) Começar treino: a metamorfose manda; nada do movimento.js no botão nem na barra nova
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false;window.__mv=[];
      const o=new MutationObserver(rs=>rs.forEach(r=>{const t=r.target;if(t.classList&&t.classList.contains('mv-sucesso'))__mv.push(t.dataset.a||t.className)}));o.observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});window.__mvO=o});
    await p.tap('[data-a=start]');await p.ate(()=>window.__pausado);
    const bm=await p.evaluate(VT=>{const f=new Function('a','return '+VT);return document.getAnimations().filter(a=>!f(a)&&a.playState==='running'&&a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#app')&&!(a instanceof CSSAnimation)&&!(a instanceof CSSTransition&&a.transitionProperty==='background-color')).map(a=>(a.effect.target.className||a.effect.target.tagName)+':'+(a.transitionProperty||a.id||a.constructor.name))},VT);
    ok(bm.length===0&&(await p.evaluate(()=>window.__mv.length))===0,'Começar treino: só a metamorfose (sem esmagar/✓ nem cascata por cima) '+JSON.stringify(bm));
    await p.screenshot({path:path.join(QUADROS,'conv-comecar-0.png')});
    await p.evaluate(LER_GRUPO,120);await p.screenshot({path:path.join(QUADROS,'conv-comecar-120.png')});
    await p.evaluate(()=>{window.__as.forEach(a=>a.play());window.__mvO.disconnect()});
    await p.waitForSelector('#w-0-0');await p.ate(()=>!document.documentElement.classList.contains('g-trans'));
    // (d) arrasto da série começando no ✓: a antecipação é cancelada sem mola (sem salto)
    await p.fill('#w-0-0','60');await p.fill('#r-0-0','10');await p.evaluate(()=>document.activeElement.blur());
    let [cx,cy]=await p.centro(linha(0,0)+' [data-a=check]');let ck=null;
    // amostra a escala do ✓ a cada quadro: encolhe no toque e, no arrasto, volta sem passar de 1 (mola daria ~1.004)
    await p.evaluate(s=>{const b=document.querySelector(s);window.__esc=[];const t0=performance.now();const f=()=>{if(!b.isConnected||performance.now()-t0>700)return;__esc.push(new DOMMatrix(getComputedStyle(b).transform).a);requestAnimationFrame(f)};requestAnimationFrame(f)},linha(0,0)+' [data-a=check]');
    // segura o dedo no ✓ (a antecipação encolhe o botão) e então arremessa a linha para a direita
    await p.toque('touchStart',cx-6,cy);await espera(140);
    for(let i=1;i<=3;i++)await p.toque('touchMove',cx-6+16*i,cy);
    ck=await p.evaluate(s=>{const b=document.querySelector(s);return b?{aperto:b.classList.contains('mv-aperto')}:null},linha(0,0)+' [data-a=check]');
    await p.toque('touchEnd');
    const esc=await p.evaluate(()=>({min:Math.min(...__esc),max:Math.max(...__esc)}));
    ok(ck&&!ck.aperto&&esc.min<0.995&&esc.max<=1.0005,`arrastar a série cancela a antecipação do toque sem salto nem mola (escala ${esc.min.toFixed(3)} → máx ${esc.max.toFixed(4)})`);
    ok(await p.ate(s=>document.querySelector(s+'.ok'),linha(0,0)),'…e o swipe conclui a série');
    await p.screenshot({path:path.join(QUADROS,'conv-swipe-fim.png')});
    // (c) Descartar treino volta pela metamorfose: sem cascata por cima da View Transition
    await p.ate(()=>!document.documentElement.classList.contains('g-snap'));// encaixe da rolagem com o dedo já desligou
    const [dx_,dy_]=await p.centro('[data-a=cancel]');await espera(400);// toque logo depois de um arremesso só para o fling (Chrome)
    await p.touchscreen.tap(dx_,dy_);
    await p.waitForSelector('#modal.on [data-a=ask-ok]');await espera(350);
    await p.evaluate(()=>{window.__pausar=true;window.__pausado=false});
    await p.tap('[data-a=ask-ok]');await p.ate(()=>window.__pausado);
    const cas=await p.evaluate(VT=>{const f=new Function('a','return '+VT);return document.getAnimations().filter(a=>!f(a)&&!(a instanceof CSSTransition)&&a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#app')).length},VT);
    ok(await p.evaluate(()=>document.querySelector('#app .hero')!=null)&&cas===0,'descartar: a tela volta pela metamorfose, sem cascata por cima ('+cas+' animações)');
    await p.evaluate(()=>window.__as.forEach(a=>a.play()));await p.ate(()=>!document.documentElement.classList.contains('g-trans'));
    await ctx.close();
    // (e) uso frequente ('nenhum'): nem crescer, nem mola — troca na hora
    ({ctx,p}=await novo());
    await p.goto(srv.url+'/index.html#exercicios');await p.evaluate(()=>localStorage.setItem('ficha.uso',JSON.stringify({modal:99})));
    await p.reload();await p.waitForSelector(card);
    await p.tap(card);await p.waitForSelector('#modal.on');
    const nn=await p.evaluate(()=>({vts:window.__vts||0,an:document.getAnimations().filter(a=>!(a instanceof CSSAnimation)&&a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#modal')&&a.effect.getComputedTiming().endTime>1).map(a=>a.transitionProperty||a.constructor.name)}));
    ok(nn.vts===0&&nn.an.length===0,'modal de uso frequente: sem View Transition e sem mola/fade ('+JSON.stringify(nn)+')');
    await ctx.close();

    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Gestos: tudo certo. Quadros em '+QUADROS);
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
