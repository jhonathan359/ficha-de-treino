// Teste de fumaça ponta a ponta: roda o fluxo principal num celular simulado.
// Uso: node tests/smoke.cjs   (falha com código 1 se algo quebrar)
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
const espera=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:844}});await require('./perfil.cjs')(p);
  const erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&!/^https:\/\/raw\.githubusercontent/.test(m.location().url||'')&&erros.push(m.text()));
  // Sem rede externa: imagens remotas viram um PNG de 1px, páginas viram HTML vazio.
  const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
  const externos=[];
  await p.route(u=>!u.href.startsWith(srv.url),r=>{const t=r.request().resourceType();externos.push(r.request().url());
    if(/free-exercise-db/.test(r.request().url())&&p.semFotos)return r.abort();
    return r.fulfill(t==='image'?{status:200,contentType:'image/png',body:PNG}:t==='document'?{status:200,contentType:'text/html',body:'<!doctype html><title>yt</title>'}:{status:200,body:''})});
  try{
    // a gravação do treino é agrupada e feita logo depois do quadro pintado: espera um quadro antes de ler
    const lerAtivo=pg=>pg.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(()=>r(JSON.parse(localStorage.getItem('ficha.ativo'))),0))));
    const ativo=()=>lerAtivo(p);
    const serie=(ix,si)=>`.ex[data-ix="${ix}"] .set[data-si="${si}"]`;
    // abrir/fechar detalhe e começar treino passam por View Transition: o DOM muda um quadro depois do toque
    const ate=fn=>p.waitForFunction(fn,null,{timeout:3000}).then(()=>true,()=>false);
    await p.goto(srv.url+'/index.html#hoje');
    await p.waitForSelector('[data-a=trocar]');
    ok(await p.locator('.week .dy').count()===7,'faixa da semana com 7 dias');

    // descanso 0 s no crucifixo (bi-set): configurado na Semana
    await p.goto(srv.url+'/index.html#semana');await p.waitForSelector('#wd1');
    await p.click('[data-p=A] > summary');
    await p.fill('[data-p=A] .it[data-ix="2"] [data-f=irest]','0');await espera(700);

    await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('[data-a=trocar]');
    await p.click('[data-a=trocar]');await p.click('[data-a=pick][data-p=A]');await p.click('[data-a=start]');await p.waitForSelector('.ex[data-ix="0"] .ex-mini');
    ok(await p.locator('.ex[data-ix="0"] .ex-mini .anim-p img.q').count()===2,'miniatura animada no card do exercício');
    await p.click('.ex[data-ix="0"] .ex-mini');ok(await ate(()=>document.querySelector('#modal.on .anim-g')),'tocar na miniatura abre o modal');
    ok(await p.locator('#mbx > .g-alca:first-child').count()===1,'sheet com alça para arrastar (js/gestos.js)');
    await p.click('#mbx [data-a=m-x]');await ate(()=>!document.querySelector('#modal.on'));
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
    await p.click('.ex[data-ix="2"] [data-a=menu]');
    for(let k=0;k<2;k++)await p.click('.ex[data-ix="2"] [data-a=rm-set]');
    ok(await p.locator('.ex[data-ix="2"] .set[data-si]').count()===1,'− Série remove a série');
    ok(await p.locator('.ex[data-ix="2"] [data-a=rm-set]').isDisabled(),'mínimo de 1 série (− Série desativado)');
    ok(await p.locator('.ex[data-ix="2"] .set[data-si]').count()===1,'mínimo de 1 série');
    await p.click('.ex[data-ix="0"] [data-a=menu]');
    await p.click('.ex[data-ix="0"] [data-a=rm-set]');await p.click('.ex[data-ix="0"] [data-a=rm-set]');await p.click('.ex[data-ix="0"] [data-a=rm-set]');
    ok(await p.locator('.ex[data-ix="0"] .set[data-si]').count()===1,'séries concluídas também podem ser removidas');
    ok((await p.textContent('#toast')).includes('estava feita'),'aviso diz que a série estava feita');
    await p.click('#toast [data-a=undo]');
    a=await ativo();
    ok(a.items[0].sets.length===2&&a.items[0].sets[1].done&&a.items[0].sets[1].w==='60','Desfazer devolve a série concluída');
    await p.click('.ex[data-ix="5"] [data-a=menu]');await p.click('.ex[data-ix="5"] [data-a=rm-ex]');
    ok(await p.locator('.ex[data-ix]').count()===5,'tirar exercício sem modal');
    await p.click('#toast [data-a=undo]');
    ok(await p.locator('.ex[data-ix]').count()===6,'Desfazer devolve o exercício');

    // modal: foco preso e devolvido
    await p.focus('.ex[data-ix="0"] [data-a=info]');await p.keyboard.press('Enter');
    ok(await ate(()=>document.querySelector('#modal.on [role=dialog][aria-modal=true]')),'modal com semântica de diálogo');
    for(let k=0;k<8;k++)await p.keyboard.press('Tab');
    ok(await p.evaluate(()=>document.querySelector('#mbx').contains(document.activeElement)),'Tab não sai do modal');
    await p.keyboard.press('Escape');
    ok(await ate(()=>document.activeElement.dataset.a==='info'),'foco volta para quem abriu o modal');
    await p.focus('.ex[data-ix="1"] [data-a=info]');await p.keyboard.press('Enter');await p.waitForSelector('#modal.on .anim-g');
    await p.evaluate(()=>dispatchEvent(new HashChangeEvent('hashchange')));// a tela redesenha com o modal aberto
    await p.keyboard.press('Escape');
    ok(await ate(()=>document.activeElement.dataset.a==='info'&&document.activeElement.closest('[data-ix]').dataset.ix==='1'),'foco volta mesmo se a tela foi redesenhada com o modal aberto');
    await p.click('.ex[data-ix="1"] [data-a=menu]');await p.focus('.ex[data-ix="1"] [data-a=add-set]');await p.keyboard.press('Enter');
    ok(await p.evaluate(()=>document.activeElement.dataset.a==='add-set'&&document.activeElement.closest('[data-ix]').dataset.ix==='1'),'foco preservado depois de redesenhar');

    await p.click('[data-a=finish]');
    ok(await p.locator('#modal.on').count()===1,'resumo ao finalizar');
    ok(/min|h$/.test(await p.textContent('#mbx .st b')),'duração formatada (min / h)');
    await p.click('#mbx [data-a=m-x]');
    await p.goto(srv.url+'/index.html#progresso');await p.waitForSelector('#chart');
    ok(await p.locator('details.hs').count()===1,'treino aparece no histórico');
    await p.goto(srv.url+'/index.html#semana');await p.waitForSelector('#wd1');
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector('.lib button');
    ok(await p.locator('.lib button:not([hidden])').count()>=30,'biblioteca carregada');
    ok(await p.locator('.lib button .anim').count()>=30,'miniaturas na biblioteca');
    // Mídia de execução: animação com 2 quadros e crédito
    await p.click('.lib button[data-e=supino]');await p.waitForSelector('#modal.on .anim-g');
    ok(await p.locator('#modal .anim-g img.q').count()===2,'animação do exercício com 2 quadros');
    ok(await p.locator('#modal .anim-g img.q0').getAttribute('src')==='assets/exercicios/supino/0.svg','quadro local do Everkinetic');
    ok(await p.evaluate(()=>document.querySelector('#modal .anim-g img.q0').naturalWidth>0),'ilustração local carregou');
    ok(/Everkinetic/.test(await p.textContent('#modal .mid-cr'))&&/CC BY-SA 4\.0/.test(await p.textContent('#modal .mid-cr')),'crédito Everkinetic visível');
    await p.click('#modal [data-a=mid-pp]');
    ok(await p.locator('#modal .anim-g.pausado').count()===1,'botão pausa a animação');
    await p.click('#modal [data-a=mid-fonte][data-f-mid=foto]');
    ok(await p.evaluate(()=>document.activeElement.dataset.fMid==='foto'),'foco fica no seletor depois de trocar a mídia');
    ok((await p.locator('#modal [data-a=mid-fonte]').first().boundingBox()).height>=44,'botões Ilustração|Foto com 44px');
    ok(/free-exercise-db\/[0-9a-f]{40}\/exercises\//.test(await p.locator('#modal .anim-g img.q0').getAttribute('src')),'seletor troca para foto (URL fixada em commit)');
    ok(/free-exercise-db/.test(await p.textContent('#modal .mid-cr')),'crédito das fotos visível');
    await p.click('#modal [data-a=mid-fonte][data-f-mid=ilu]');
    // YouTube: link inválido mostra erro, link válido vira miniatura e depois iframe
    // exercício com vídeo sugerido (trazido do "Treino a dois"): toca aqui, e o campo pra colar outro fica no "Colar outro vídeo"
    ok(/Vídeo sugerido/.test(await p.textContent('#modal .vid h3'))&&/jquULgHfNh8/.test(await p.locator('#modal .yt-capa').getAttribute('data-yt')),'vídeo sugerido do supino no detalhe');
    await p.click('#modal .vid-tr summary');
    await p.fill('#vurl','isso não é link');await p.click('#modal [data-a=save-v]');
    ok((await p.textContent('#verr')).length>10&&await p.locator('#modal.on').count()===1,'link inválido mostra erro');
    await p.fill('#vurl','https://www.youtube.com/watch?v=abc');await p.click('#modal [data-a=save-v]');
    ok(/Não achei o vídeo/.test(await p.textContent('#verr')),'link do YouTube sem vídeo mostra erro');
    await p.fill('#vurl','https://youtu.be/dQw4w9WgXcQ?t=1m5s');await p.press('#vurl','Enter');
    await p.waitForSelector('#modal .yt-capa');
    ok(/img\.youtube\.com\/vi\/dQw4w9WgXcQ\/hqdefault\.jpg/.test(await p.locator('#modal .yt-capa img').getAttribute('src')),'miniatura do vídeo com play');
    await p.click('#modal [data-a=yt-play]');
    const src=await p.locator('#modal .yt iframe').getAttribute('src');
    ok(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/.test(src)&&/start=65/.test(src)&&/playsinline=1/.test(src),'iframe youtube-nocookie com ID e tempo certos');
    ok(await p.locator('#modal .yt iframe').getAttribute('referrerpolicy')==='strict-origin-when-cross-origin','iframe com referrerpolicy');
    ok(await p.evaluate(()=>document.activeElement.tagName==='IFRAME'),'foco vai para o player ao tocar');
    ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('ficha.v1')).R.videos.supino)==='https://youtu.be/dQw4w9WgXcQ?t=1m5s','link salvo em R.videos');
    await p.click('#mbx [data-a=m-x]');
    await p.click('.lib button[data-e=face-pull]');await p.waitForSelector('#modal.on .anim-g');
    await p.fill('#vurl','youtube.com/shorts/aBcDeFgHiJ0');await p.click('#modal [data-a=save-v]');
    await p.waitForSelector('#modal .yt.yt-short');ok(true,'shorts em 9:16');
    ok(await p.locator('#modal [data-a=mid-fonte]').count()===0&&/free-exercise-db/.test(await p.textContent('#modal .mid-cr')),'sem Everkinetic usa foto como fallback');
    await p.click('#mbx [data-a=m-x]');
    // Foto remota fora do ar: estado sem mídia, sem ícone quebrado
    p.semFotos=true;
    await p.click('.lib button[data-e=hip-thrust]');await p.waitForSelector('#modal .anim-g.falhou');
    ok(await p.locator('#modal .anim-g.falhou .anim-vz').isVisible(),'foto que falha mostra estado sem mídia');
    p.semFotos=false;await p.click('#mbx [data-a=m-x]');
    // link do YouTube com http:// é salvo como https://
    await p.click('.lib button[data-e=supino]');await p.waitForSelector('#modal.on .vid');
    await p.click('#modal .vid-tr summary');await p.fill('#vurl','http://www.youtube.com/watch?v=dQw4w9WgXcQ');await p.click('#modal [data-a=save-v]');
    await p.waitForSelector('#modal .yt-capa');
    ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('ficha.v1')).R.videos.supino)==='https://www.youtube.com/watch?v=dQw4w9WgXcQ','link http do YouTube salvo como https');
    await p.click('#mbx [data-a=m-x]');
    // dado salvo (backup/nuvem) com link que não é https nunca vira <a href>
    await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('ficha.v1'));d.R.videos.crucifixo='javascript:alert(1)';localStorage.setItem('ficha.v1',JSON.stringify(d));const q=JSON.parse(localStorage.getItem('ficha.par'));q.videos.crucifixo='javascript:alert(1)';localStorage.setItem('ficha.par',JSON.stringify(q))});
    await p.reload();await p.waitForSelector('.lib button');
    await p.click('.lib button[data-e=crucifixo]');await p.waitForSelector('#modal.on .vid');
    ok(await p.locator('#modal a[href^="javascript"]').count()===0,'link salvo sem https não vira link clicável');
    await p.click('#mbx [data-a=m-x]');await ate(()=>!document.querySelector('#modal.on'));
    // salvar vídeo redesenha a tela com o modal aberto: ao fechar, o foco volta para o exercício certo
    await p.focus('.lib button[data-e=rosca-alt]');await p.keyboard.press('Enter');await p.waitForSelector('#modal.on #vurl');
    await p.fill('#vurl','https://youtu.be/dQw4w9WgXcQ');await p.press('#vurl','Enter');await p.waitForSelector('#modal .yt-capa');
    await p.keyboard.press('Escape');
    ok(await ate(()=>document.activeElement.dataset.e==='rosca-alt'),'depois de salvar vídeo, o foco volta para o exercício');
    const largura=await p.evaluate(()=>document.documentElement.scrollWidth);
    ok(largura<=390,'sem rolagem horizontal em 390px');

    await p.fill('#libq','triceps');
    ok(await p.locator('.lib button:not([hidden])').count()>=2,'busca "triceps" sem acento encontra');
    await p.fill('#libq','peito');
    ok(await p.locator('.lib button:not([hidden])').count()>=4,'busca por músculo ("peito")');
    await p.fill('#libq','elevacao');
    ok(await p.locator('.lib button:not([hidden])').count()>=1,'busca "elevacao" encontra Elevação lateral');

    // dados antigos (com 0 kg do bug B1) + recorde na hora, a 360px e com movimento reduzido
    const ctx=await b.newContext({viewport:{width:360,height:740},reducedMotion:'reduce'});
    await require('./perfil.cjs')(ctx);const q=await ctx.newPage();
    q.on('pageerror',e=>erros.push(e.message));q.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
    await q.goto(srv.url+'/index.html#hoje');
    await q.evaluate(()=>{const d=Date.now()-864e5,k=new Date(d).toISOString().slice(0,10);
      localStorage.setItem('ficha.v1',JSON.stringify({S:[{id:'s1',date:k,start:d-36e5,end:d,plan:'A',name:'Treino A',note:'',items:[{ex:'supino',sets:[{w:80,r:8},{w:80,r:8}]},{ex:'crucifixo',sets:[{w:0,r:10}]}]}]}));
      localStorage.setItem('ficha.ativo',JSON.stringify({id:'s2',plan:'A',name:'Treino A · Peito, ombro e tríceps',start:Date.now(),note:'',items:[{ex:'supino',target:2,reps:'6-10',rest:120,sets:[{w:'',r:'',done:false},{w:'',r:'',done:false}]},{ex:'crucifixo',target:1,reps:'10-15',rest:60,sets:[{w:'',r:'',done:false}]}]}))});
    await q.reload();await q.waitForSelector('#w-0-0');
    ok(true,'treino salvo no formato antigo carrega');
    await q.click('.ex[data-ix="0"] .set[data-si="0"] [data-a=check]');
    let a2=await lerAtivo(q);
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

    // ===== Dois perfis no mesmo aparelho (sem Supabase): login por PIN, progressão e a dupla =====
    {const c2=await b.newContext({viewport:{width:390,height:844}});const r=await c2.newPage();// sem perfil salvo: pede login
     r.on('pageerror',e=>erros.push(e.message));r.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
     await r.route(u=>!u.href.startsWith(srv.url),x=>x.fulfill({status:200,body:''}));
     await r.goto(srv.url+'/index.html#hoje');await r.waitForSelector('#login:not([hidden]) [data-lg=perfil]');
     ok(await r.locator('[data-lg=perfil]').count()===2,'login: escolhe entre os dois perfis do config.js');
     const pin=async d=>{for(const n of d)await r.click(`[data-lg=n][data-n="${n}"]`)};
     await r.click('[data-lg=perfil][data-u=ela]');await pin('1111');
     ok(/PIN errado/.test(await r.textContent('#lg-msg'))&&await r.locator('#login:not([hidden])').count()===1,'PIN errado não entra');
     await pin('4321');await r.waitForSelector('#login[hidden]',{state:'attached'});await r.waitForSelector('[data-a=trocar]');
     ok(await r.evaluate(()=>JSON.parse(localStorage.getItem('ficha.perfil'))==='ela'&&JSON.parse(localStorage.getItem('ficha.dono'))==='ela'),'PIN certo entra; primeiro perfil do aparelho fica com as chaves de sempre');
     await r.click('[data-a=trocar]');await r.click('[data-a=pick][data-p=A]');await r.click('[data-a=start]');await r.waitForSelector('#w-0-0');
     ok(await r.locator('.ex[data-ix="0"] .set[data-si]').count()===2&&/Começo/.test(await r.textContent('.ex[data-ix="0"] .sug')),'modo iniciante: 2 séries e recado de começo');
     await r.goto(srv.url+'/index.html#progresso');await r.waitForSelector('#conta [data-a=sair]');
     await r.click('#conta [data-a=sair]');await r.click('[data-a=ask-ok]');await r.waitForSelector('#login:not([hidden]) [data-lg=perfil]');
     ok(true,'"Trocar de perfil" volta pro login');
     // histórico do Ele: supino 4 × 60 × 10 (topo da faixa 6-10) → sobe carga
     await r.evaluate(()=>{const t=Date.now()-2*864e5,d=new Date(t),p=n=>String(n).padStart(2,'0');localStorage.setItem('ficha.v1.ele',JSON.stringify({S:[{id:'h1',date:d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),start:t,end:t+3e6,plan:'A',name:'Treino A',items:[{ex:'supino',sets:[0,1,2,3].map(()=>({w:60,r:10}))}]}]}))});
     await r.click('[data-lg=perfil][data-u=ele]');await pin('1234');await r.waitForSelector('[data-a=start],[data-a=trocar]');
     ok(await r.evaluate(()=>JSON.parse(localStorage.getItem('ficha.v1.ele')).S.length===1),'segundo perfil tem a sua chave (ficha.v1.ele)');
     ok(/Ela: 0\/\d+ séries/.test(await r.textContent('.hero')),'tela inicial mostra como o outro está no treino');
     await r.click('[data-a=start]');await r.waitForSelector('#w-0-0');
     ok(await r.evaluate(()=>new Promise(k=>requestAnimationFrame(()=>setTimeout(()=>k(!!localStorage.getItem('ficha.ativo.ele')),0)))),'treino do segundo perfil em ficha.ativo.ele');
     ok(/Sobe carga/.test(await r.textContent('.ex[data-ix="0"] .sug'))&&await r.getAttribute('#w-0-0','placeholder')==='62,5','progressão: bateu o topo em todas, sobe 2,5 kg (62,5)');
     ok(await r.getAttribute('#r-0-0','placeholder')==='6','progressão: reps voltam pro piso da faixa');
     ok(/Juntos: Ela faz 2 × 10/.test(await r.textContent('.ex[data-ix="0"] .duo')),'card mostra o que o outro faz no mesmo exercício');
     ok(/Ela: 0\/\d+ séries/.test(await r.textContent('#bpg')),'barra do treino mostra o progresso do outro');
     await r.click('[data-a=check-cur]');
     ok(await r.evaluate(()=>new Promise(k=>requestAnimationFrame(()=>setTimeout(()=>k(JSON.parse(localStorage.getItem('ficha.ativo.ele')).items[0].sets[0].w),0))))==='62,5','✓ usa a carga da progressão');
     // editar a ficha do outro no mesmo aparelho não apaga a semana nem quebra o perfil dele
     await r.goto(srv.url+'/index.html#semana');await r.waitForSelector('#wd1');
     await r.click('[data-a=ed-p][data-u=ela]');await r.click('[data-a=add-plan]');await r.waitForSelector('details.ficha[data-p=D]');
     await r.click('[data-p=A] > summary');await r.click('[data-p=A] .it[data-ix="0"] [data-a=cp-it]').catch(()=>{});
     ok(await r.evaluate(()=>{const v=JSON.parse(localStorage.getItem('ficha.v1'));return!!(v&&v.R&&v.R.plans&&v.R.plans.D)}),'nova ficha criada pros dois (ficha do outro salva na chave dele)');
     await r.goto(srv.url+'/index.html#progresso');await r.click('#conta [data-a=sair]');await r.click('[data-a=ask-ok]');
     await r.waitForSelector('[data-lg=perfil][data-u=ela]');await r.click('[data-lg=perfil][data-u=ela]');await pin('4321');
     await r.goto(srv.url+'/index.html#semana');await r.waitForSelector('#wd1');
     ok(await r.locator('details.ficha[data-p=D]').count()===1&&await r.locator('.week, #wd1').count()>0,'o outro entra e vê a ficha nova, sem erro');
     await c2.close()}

    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
