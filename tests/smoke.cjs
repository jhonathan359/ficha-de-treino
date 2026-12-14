// Teste de fumaça ponta a ponta: roda o fluxo principal num celular simulado.
// Uso: node tests/smoke.cjs   (falha com código 1 se algo quebrar)
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
const espera=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:844}});
  const erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
  try{
    const ativo=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ficha.ativo')));
    const serie=(ix,si)=>`.ex[data-ix="${ix}"] .set[data-si="${si}"]`;
    await p.goto(srv.url+'/index.html#hoje');
    await p.waitForSelector('[data-a=pick]');
    ok(await p.locator('.week .dy').count()===7,'faixa da semana com 7 dias');

    // descanso 0 s no crucifixo (bi-set): configurado na Semana
    await p.goto(srv.url+'/index.html#semana');await p.waitForSelector('#wd1');
    await p.fill('[data-p=A] .it[data-ix="2"] [data-f=irest]','0');await espera(700);

    await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('[data-a=pick]');
    await p.click('[data-a=pick][data-p=A]');await p.click('[data-a=start]');
    await p.fill('#w-0-0','60');await p.fill('#r-0-0','10');
    await p.click(serie(0,0)+' [data-a=check]');
    ok(await p.locator(serie(0,0)+'.ok').count()===1,'série marcada como feita');
    ok(await p.locator('#rest.on').count()===1,'timer de descanso iniciou');
    ok(await p.locator(serie(0,1)+'.cur').count()===1,'próxima série fica destacada');
    ok((await p.textContent('#bpg')).includes('1/19 séries'),'barra de progresso conta as séries');
    const altBarra=await p.evaluate(()=>document.querySelector('.bar').getBoundingClientRect().height);
    ok(altBarra<=64,'barra do treino em uma linha ('+altBarra+'px)');

    // B1: série 1 = 80 × 8, ✓ na série 2 vazia herda a série 1 de hoje, nunca 0
    await p.fill('#w-3-0','80');await p.fill('#r-3-0','8');await p.click(serie(3,0)+' [data-a=check]');
    await p.click(serie(3,1)+' [data-a=check]');
    let a=await ativo();
    ok(a.items[3].sets[1].done&&a.items[3].sets[1].w==='80'&&a.items[3].sets[1].r==='8','✓ em série vazia repete a série anterior de hoje (80 × 8)');
    ok(await p.inputValue('#w-3-1')==='80','campo mostra a carga preenchida');
    await p.click(serie(0,1)+' [data-a=check]');
    a=await ativo();
    ok(a.items[0].sets[1].w==='60'&&a.items[0].sets[1].r==='10','✓ na série 2 do supino repete 60 × 10');

    // timer sobrevive ao recarregar
    const antes=a.rest&&a.rest.end;
    await p.reload();await p.waitForSelector('#w-0-0');
    ok(await p.inputValue('#w-0-0')==='60','treino em andamento sobrevive ao recarregar');
    ok(await p.locator('#rest.on').count()===1&&(await ativo()).rest.end===antes,'timer de descanso continua depois de recarregar');
    ok(/^[12]:\d\d$/.test(await p.textContent('#rt')),'timer mostra o tempo restante');

    // sem carga e sem histórico: não grava, foca o campo e avisa
    await p.click(serie(1,0)+' [data-a=check]');
    ok(await p.locator(serie(1,0)+'.ok').count()===0,'sem carga, o ✓ não grava a série');
    ok(await p.evaluate(()=>document.activeElement.id)==='w-1-0','foco vai para o campo de carga');
    ok(await p.locator('#toast.on').count()===1,'aviso pede a carga');

    // steppers
    const mais=serie(1,0)+' [data-a=step][data-k=w][data-d="1"]';
    await p.click(mais);await p.click(mais);
    ok(await p.inputValue('#w-1-0')==='5','stepper de carga sobe de 2,5 em 2,5');
    await p.click(serie(1,0)+' [data-a=step][data-k=w][data-d="-1"]');
    ok(await p.inputValue('#w-1-0')==='2,5','stepper de carga desce e usa vírgula');
    await p.click(serie(1,0)+' [data-a=step][data-k=r][data-d="1"]');
    ok(await p.inputValue('#r-1-0')==='8','stepper de reps começa no início da faixa (8-12)');
    await p.click(serie(1,0)+' [data-a=step][data-k=r][data-d="-1"]');
    ok(await p.inputValue('#r-1-0')==='7','stepper de reps desce de 1 em 1');
    await p.hover(mais);await p.mouse.down();await espera(1100);await p.mouse.up();await espera(50);
    const segurou=parseFloat((await p.inputValue('#w-1-0')).replace(',','.'));
    ok(segurou>=10,'segurar o + repete ('+segurou+' kg)');
    ok((await ativo()).items[1].sets[0].w===await p.inputValue('#w-1-0'),'valor do stepper fica salvo');
    const st=await p.locator(mais).boundingBox();
    ok(st.width>=48&&st.height>=48,'botões do stepper com 48px');
    const ck=await p.locator(serie(1,1)+' .ck').boundingBox();
    ok(ck.width>=56&&ck.height>=48,'✓ com 56px');
    await p.click(serie(1,0)+' [data-a=check]');
    ok(await p.locator(serie(1,0)+'.ok').count()===1,'série com stepper concluída');

    // descanso 0 s: não abre timer
    await p.fill('#w-2-0','12');await p.fill('#r-2-0','12');
    await p.click(serie(2,0)+' [data-a=check]');
    ok(await p.locator(serie(2,0)+'.ok').count()===1&&await p.locator('#rest.on').count()===0,'descanso de 0 s não inicia timer');

    // apagar série concluída tem desfazer
    await p.click(serie(2,0)+' [data-a=check]');await p.click(serie(2,0)+' [data-a=check]');
    for(let k=0;k<2;k++)await p.click('.ex[data-ix="2"] [data-a=rm-set]');
    ok(await p.locator('.ex[data-ix="2"] .set[data-si]').count()===1,'− Série remove a série');
    await p.click('.ex[data-ix="2"] [data-a=rm-set]');
    ok(await p.locator('.ex[data-ix="2"] .set[data-si]').count()===1,'mínimo de 1 série');
    await p.click('.ex[data-ix="0"] [data-a=rm-set]');await p.click('.ex[data-ix="0"] [data-a=rm-set]');await p.click('.ex[data-ix="0"] [data-a=rm-set]');
    ok(await p.locator('.ex[data-ix="0"] .set[data-si]').count()===1,'séries concluídas também podem ser removidas');
    ok((await p.textContent('#toast')).includes('estava feita'),'aviso diz que a série estava feita');
    await p.click('#toast [data-a=undo]');
    a=await ativo();
    ok(a.items[0].sets.length===2&&a.items[0].sets[1].done&&a.items[0].sets[1].w==='60','Desfazer devolve a série concluída');
    await p.click('.ex[data-ix="5"] [data-a=rm-ex]');
    ok(await p.locator('.ex[data-ix]').count()===5,'tirar exercício sem modal');
    await p.click('#toast [data-a=undo]');
    ok(await p.locator('.ex[data-ix]').count()===6,'Desfazer devolve o exercício');

    // modal: foco preso e devolvido
    await p.focus('.ex[data-ix="0"] [data-a=info]');await p.keyboard.press('Enter');
    ok(await p.locator('#modal.on [role=dialog][aria-modal=true]').count()===1,'modal com semântica de diálogo');
    for(let k=0;k<8;k++)await p.keyboard.press('Tab');
    ok(await p.evaluate(()=>document.querySelector('#mbx').contains(document.activeElement)),'Tab não sai do modal');
    await p.keyboard.press('Escape');
    ok(await p.evaluate(()=>document.activeElement.dataset.a==='info'),'foco volta para quem abriu o modal');
    await p.focus('.ex[data-ix="1"] [data-a=info]');await p.keyboard.press('Enter');
    await p.evaluate(()=>dispatchEvent(new HashChangeEvent('hashchange')));// a tela redesenha com o modal aberto
    await p.keyboard.press('Escape');
    ok(await p.evaluate(()=>document.activeElement.dataset.a==='info'&&document.activeElement.closest('[data-ix]').dataset.ix==='1'),'foco volta mesmo se a tela foi redesenhada com o modal aberto');
    await p.focus('.ex[data-ix="1"] [data-a=add-set]');await p.keyboard.press('Enter');
    ok(await p.evaluate(()=>document.activeElement.dataset.a==='add-set'&&document.activeElement.closest('[data-ix]').dataset.ix==='1'),'foco preservado depois de redesenhar');

    await p.click('[data-a=finish]');
    ok(await p.locator('#modal.on').count()===1,'resumo ao finalizar');
    ok(/min|h$/.test(await p.textContent('#mbx .st b')),'duração formatada (min / h)');
    await p.click('#mbx [data-a=m-x]');
    await p.goto(srv.url+'/index.html#progresso');await p.waitForSelector('#chart');
    ok(await p.locator('details.hs').count()===1,'treino aparece no histórico');
    await p.goto(srv.url+'/index.html#semana');await p.waitForSelector('#wd1');
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector('.lib button');
    ok(await p.locator('.lib button').count()>=30,'biblioteca carregada');
    const largura=await p.evaluate(()=>document.documentElement.scrollWidth);
    ok(largura<=390,'sem rolagem horizontal em 390px');

    await p.fill('#libq','triceps');
    ok(await p.locator('.lib button').count()>=2,'busca "triceps" sem acento encontra');
    await p.fill('#libq','peito');
    ok(await p.locator('.lib button').count()>=4,'busca por músculo ("peito")');
    await p.fill('#libq','elevacao');
    ok(await p.locator('.lib button').count()>=1,'busca "elevacao" encontra Elevação lateral');

    // dados antigos (com 0 kg do bug B1) + recorde na hora, a 360px e com movimento reduzido
    const ctx=await b.newContext({viewport:{width:360,height:740},reducedMotion:'reduce'});
    const q=await ctx.newPage();
    q.on('pageerror',e=>erros.push(e.message));q.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
    await q.goto(srv.url+'/index.html#hoje');
    await q.evaluate(()=>{const d=Date.now()-864e5,k=new Date(d).toISOString().slice(0,10);
      localStorage.setItem('ficha.v1',JSON.stringify({S:[{id:'s1',date:k,start:d-36e5,end:d,plan:'A',name:'Treino A',note:'',items:[{ex:'supino',sets:[{w:80,r:8},{w:80,r:8}]},{ex:'crucifixo',sets:[{w:0,r:10}]}]}]}));
      localStorage.setItem('ficha.ativo',JSON.stringify({id:'s2',plan:'A',name:'Treino A · Peito, ombro e tríceps',start:Date.now(),note:'',items:[{ex:'supino',target:2,reps:'6-10',rest:120,sets:[{w:'',r:'',done:false},{w:'',r:'',done:false}]},{ex:'crucifixo',target:1,reps:'10-15',rest:60,sets:[{w:'',r:'',done:false}]}]}))});
    await q.reload();await q.waitForSelector('#w-0-0');
    ok(true,'treino salvo no formato antigo carrega');
    await q.click('.ex[data-ix="0"] .set[data-si="0"] [data-a=check]');
    let a2=await q.evaluate(()=>JSON.parse(localStorage.getItem('ficha.ativo')));
    ok(a2.items[0].sets[0].w==='80'&&a2.items[0].sets[0].r==='8','sem valor hoje, usa a mesma série da última sessão');
    await q.fill('#w-0-1','85');await q.click('.ex[data-ix="0"] .set[data-si="1"] [data-a=check]');
    ok(await q.locator('.ex[data-ix="0"] .selo').count()===1,'selo "Recorde!" aparece na hora da série');
    ok(await q.locator('canvas.confete').count()===0,'sem confete com movimento reduzido');
    await q.click('.ex[data-ix="1"] .set[data-si="0"] [data-a=check]');
    ok(await q.locator('.ex[data-ix="1"] .set[data-si="0"].ok').count()===0&&await q.evaluate(()=>document.activeElement.id)==='w-1-0','0 kg salvo pelo bug antigo não é propagado');
    a2=await q.evaluate(()=>JSON.parse(localStorage.getItem('ficha.v1')));
    ok(a2.S[0].items[1].sets[0].w===0,'histórico antigo continua intacto');
    ok(await q.evaluate(()=>document.documentElement.scrollWidth)<=360,'sem rolagem horizontal em 360px');
    await ctx.close();

    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
