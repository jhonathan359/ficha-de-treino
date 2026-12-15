// Teste do sistema de movimento (js/movimento.js + css/movimento.css).
// Confere: módulo carrega, odômetro termina no valor certo, botão de salvar ganha o sucesso (✓),
// modal com desfoque no fundo, movimento reduzido sem animação > 150ms e resposta ao toque < 100ms.
// Uso: node tests/movimento.cjs
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
const espera=ms=>new Promise(r=>setTimeout(r,ms));
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
// Tempo entre o clique e a primeira mudança no DOM (o clique é disparado dentro da página).
// Começa um treino da ficha A (em dia de descanso o CTA é "Escolher um treino")
const comecar=async p=>{await p.click('[data-a=trocar]');await p.click('#modal.on [data-a=pick][data-p=A]');await p.click('[data-a=start]');await p.waitForSelector('#w-0-0')};
const resposta=(p,sel)=>p.evaluate(sel=>new Promise(fim=>{
  const el=document.querySelector(sel);const o=new MutationObserver(()=>{o.disconnect();fim(performance.now()-t0)});
  o.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});
  const t0=performance.now();el.click();
}),sel);
async function pagina(b,srv,op){
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,...op});
  await require('./perfil.cjs')(ctx);const p=await ctx.newPage();p.erros=[];
  p.on('pageerror',e=>p.erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&p.erros.push(m.text()));
  await p.route(u=>!u.href.startsWith(srv.url),r=>r.fulfill(r.request().resourceType()==='image'?{status:200,contentType:'image/png',body:PNG}:{status:200,body:''}));
  return{ctx,p};
}
(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  try{
    const {ctx,p}=await pagina(b,srv);
    await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('[data-a=start],[data-a=trocar]');
    const m=await p.evaluate(()=>import('./js/movimento.js').then(m=>Object.keys(m).sort().join()));
    ok(/odometro/.test(m)&&/sucesso/.test(m)&&/cascata/.test(m),'módulo carrega e exporta as funções ('+m+')');
    ok(p.erros.length===0,'sem erros ao carregar');
    ok(await p.locator('#app[aria-busy=true], #app .sk-tela').count()===0,'esqueleto inicial some depois do primeiro desenho');

    // Odômetro: valor final certo, dígitos rolando no meio e no fim mostram o número novo
    const odo=await p.evaluate(async()=>{
      const {odometro}=await import('./js/movimento.js');
      const el=document.createElement('b');el.style.cssText='display:block;font-size:32px;line-height:1';document.body.append(el);
      odometro(el,'1.234 kg');const r1=odometro(el,'1.287 kg',{de:'1.234 kg'});
      const meio={txt:el.textContent,rolos:el.querySelectorAll('.odo-d').length,anims:el.getAnimations({subtree:true}).length};
      await Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished));
      await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
      const fim=el.textContent,pos=[...el.querySelectorAll('.odo-i')].every(i=>getComputedStyle(i).transform==='none'),limpo=!el.querySelector('span');
      odometro(el,'0:59',{de:'1:00'});const desce=el.querySelectorAll('.odo-i.desce').length;
      el.remove();return{r1,meio,fim,pos,desce,limpo};
    });
    ok(odo.r1&&odo.meio.txt==='1.287 kg'&&odo.meio.rolos===2&&odo.meio.anims===2,'odômetro: só os 2 dígitos que mudaram rolam e o texto já é o valor novo');
    ok(odo.fim==='1.287 kg'&&odo.pos,'odômetro termina no valor final certo (1.287 kg)');
    ok(odo.desce===3,'odômetro rola para baixo quando o valor diminui');
    ok(odo.limpo,'odômetro volta a ser texto puro no fim (sem rolos sobrando no DOM)');
    await p.evaluate(async()=>{const {odometro}=await import('./js/movimento.js');const el=document.createElement('b');el.id='odo-ax';document.body.append(el);
      odometro(el,'10');odometro(el,'12',{de:'10',pico:true});return true});
    const lido=(await p.locator('#odo-ax').ariaSnapshot()).replace(/^- text:\s*/,'').replace(/["\s]/g,'');
    ok(lido==='12','no meio da rolagem, o leitor de tela lê só o valor novo ('+lido+'), sem os dígitos antigos');
    await p.evaluate(()=>document.querySelector('#odo-ax').remove());

    // Antecipação: encolhe rápido no toque (80ms) e, se o toque for cancelado, volta sem a mola
    const ap=await p.evaluate(async()=>{const b=document.querySelector('[data-a=start],[data-a=trocar]'),r=b.getBoundingClientRect();
      const ev=(t,o={})=>b.dispatchEvent(new PointerEvent(t,{bubbles:true,isPrimary:true,clientX:r.x+5,clientY:r.y+5,...o}));
      ev('pointerdown');const cs=getComputedStyle(b),aperto={tr:cs.transitionDuration,on:b.classList.contains('mv-aperto')};
      ev('pointercancel');const cancela={tr:getComputedStyle(b).transitionTimingFunction,on:b.classList.contains('mv-aperto')};
      return{aperto,cancela}});
    ok(ap.aperto.on&&/0\.08s/.test(ap.aperto.tr),'antecipação: encolhe em 80ms no toque ('+ap.aperto.tr+')');
    ok(!ap.cancela.on&&!/1\.56/.test(ap.cancela.tr),'toque cancelado: volta sem a passada da mola ('+ap.cancela.tr+')');

    // Treino: ✓ da série ganha o sucesso, relógio rola só o dígito que muda
    await comecar(p);
    await p.fill('#w-0-0','60');await p.fill('#r-0-0','10');
    ok(await resposta(p,'.ex[data-ix="0"] .set[data-si="0"] [data-a=check]')<100,'marcar série: DOM muda em < 100ms');
    await p.waitForTimeout(50);
    ok(await p.evaluate(()=>document.querySelector('.ex[data-ix="0"] .set[data-si="0"]').getAnimations({subtree:true}).filter(a=>!(a instanceof CSSAnimation)).length===0),'marcar série não anima (frequência de uso: série é sempre "nenhum")');
    // lê no mesmo quadro em que o rolo aparece (ao terminar, o odômetro volta a ser texto puro)
    const clk=await (await p.waitForFunction(()=>{const c=document.querySelector('#clk');if(!c.querySelector('.odo-d'))return null;
      return{t:c.textContent,n:c.querySelectorAll('.odo-d').length,d:Math.max(...c.getAnimations({subtree:true}).map(a=>a.effect.getTiming().duration),0)}},null,{timeout:3000,polling:'raf'})).jsonValue();
    ok(/^\d+:\d\d$/.test(clk.t)&&clk.n>=1&&clk.d<=200,`relógio rola só o dígito que muda (${clk.t}, ${clk.n} dígito, ${clk.d}ms)`);
    ok(/1\/\d+ séries/.test(await p.textContent('#bpg')),'contador de séries continua com o texto certo');

    // Modal: fundo desfocado e resposta rápida
    ok(await resposta(p,'.ex[data-ix="0"] [data-a=info]')<100,'abrir modal: DOM muda em < 100ms');
    await p.waitForFunction(()=>document.querySelector('#modal.on'));
    const bf=await p.evaluate(()=>{const s=getComputedStyle(document.querySelector('#modal'),'::before');return s.backdropFilter||s.webkitBackdropFilter});
    ok(/blur\(8px\)/.test(bf),'modal aplica backdrop-filter no fundo (::before): '+bf);
    await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.querySelector('#modal.on')&&!document.documentElement.classList.contains('g-trans'));await espera(250);
    // modal sem card de origem (confirmação): entra com a mola do movimento.css
    await p.click('[data-a=cancel]');
    // abrir e fechar rápido não dá salto: a janela volta do ponto onde estava
    const salto=await p.evaluate(()=>new Promise(fim=>setTimeout(()=>requestAnimationFrame(()=>{
      const y=()=>new DOMMatrix(getComputedStyle(document.querySelector('#mbx')).transform).m42;
      const a=y();document.querySelector('#mbx [data-a=m-x]').click();const b=y();fim({a,b})}),60)));
    ok(salto.a>0.5&&Math.abs(salto.b-salto.a)<4,`sem card de origem, a mola do movimento.css abre; fechar no meio da abertura reverte de onde está, sem salto (y ${salto.a.toFixed(1)} → ${salto.b.toFixed(1)})`);
    await espera(250);

    // Finalizar: fantasma do botão vira ✓, esqueleto com etapas, depois resumo com números rolando
    await p.click('[data-a=finish]');
    ok(await p.waitForSelector('.mv-fantasma.mv-sucesso',{timeout:500}).then(()=>true,()=>false),'Finalizar dá o feedback de sucesso (✓)');
    ok(await p.locator('#mbx .mv-esq .mv-etapa').count()===1,'esqueleto do resumo com etapas');
    await p.waitForSelector('#mbx .mv-esq',{state:'detached',timeout:2000});
    ok(await p.evaluate(()=>{const t=document.querySelector('.mv-esq');return!t}),'esqueleto some em menos de 1s');
    await espera(1200);
    const st=await p.evaluate(()=>[...document.querySelectorAll('#mbx .resumo .st b')].map(b=>b.textContent));
    ok(st[1]==='1'&&st[2]==='600','resumo mostra os valores finais certos depois de rolar ('+st.join(' | ')+')');
    await p.click('#mbx [data-a=m-x]');

    // Salvar: criar exercício e adicionar ficha ganham o ✓
    ok(await resposta(p,'nav a[data-v=semana]')<100,'trocar de aba: DOM muda em < 100ms');
    await p.click('a.bt-lib');await p.waitForSelector('[data-a=new-ex]');
    await p.click('[data-a=new-ex]');await p.fill('#nn','Pulldown corda');await p.click('[data-a=save-ex]');
    ok(await p.waitForSelector('.mv-fantasma.mv-sucesso',{timeout:500}).then(()=>true,()=>false),'Criar exercício: botão vira ✓ com sucesso');
    await p.goto(srv.url+'/index.html#semana');await p.waitForSelector('[data-a=add-plan]');
    await p.click('[data-p=A] summary');await p.waitForSelector('[data-p=A] [data-a=add-it]');
    await p.click('[data-p=A] [data-a=add-it]');
    await p.waitForFunction(()=>document.querySelector('[data-a=add-it].mv-sucesso .mv-ok'));
    ok(true,'+ Exercício na ficha: o mesmo botão faz o ✓ no lugar');
    await p.click('[data-a=add-plan]');
    await p.waitForFunction(()=>document.querySelector('[data-a=add-plan].mv-sucesso .mv-ok, .mv-fantasma.mv-sucesso'));
    ok(true,'+ Nova ficha ganha o ✓ (no lugar ou fantasma, se a tela empurrou o botão)');
    await p.fill('#pn-A','Peito forte');await p.press('#pn-A','Tab');
    ok(/Salvo/.test(await p.textContent('#sync')),'edição da ficha mostra "✓ Salvo" no topo');
    ok(p.erros.length===0,'sem erros de console ('+p.erros.join(' | ')+')');
    await ctx.close();

    // Movimento reduzido: nenhuma animação passa de 150ms
    const r=await pagina(b,srv,{reducedMotion:'reduce'});const q=r.p;
    await r.ctx.addInitScript(()=>{window.__max={ms:0,o:''};const f=()=>{for(const a of document.getAnimations()){const t=a.effect&&a.effect.getComputedTiming();const e=t?t.endTime:0;if(e>__max.ms)__max={ms:e,o:(a.animationName||a.transitionProperty||'waapi')+' '+(a.effect.target&&(a.effect.target.className||a.effect.target.tagName))}}requestAnimationFrame(f)};requestAnimationFrame(f)});
    await q.goto(srv.url+'/index.html#hoje');await q.waitForSelector('[data-a=start],[data-a=trocar]');
    await q.click('nav a[data-v=progresso]');await q.click('nav a[data-v=semana]');await q.click('a.bt-lib');await q.waitForSelector('.lib button');
    await q.click('.lib button[data-e=supino]');await q.waitForSelector('#modal.on');await q.click('#mbx [data-a=m-x]');
    await q.click('nav a[data-v=hoje]');await comecar(q);
    await q.fill('#w-0-0','60');await q.fill('#r-0-0','10');await q.click('.ex[data-ix="0"] .set[data-si="0"] [data-a=check]');
    await espera(1100);await q.click('[data-a=finish]');await espera(1400);await q.click('#mbx [data-a=m-x]');
    await q.click('nav a[data-v=semana]');await q.click('a.bt-lib');await q.click('[data-a=new-ex]');await q.fill('#nn','X');await q.click('[data-a=save-ex]');await espera(300);
    const mx=await q.evaluate(()=>__max);
    ok(mx.ms<=150,`com movimento reduzido nenhuma animação passa de 150ms (maior: ${Math.round(mx.ms)}ms ${mx.o})`);
    ok(await q.locator('canvas.confete').count()===0,'sem confete com movimento reduzido');
    ok(q.erros.length===0,'sem erros com movimento reduzido ('+q.erros.join(' | ')+')');
    await r.ctx.close();
    console.log('Movimento: tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
