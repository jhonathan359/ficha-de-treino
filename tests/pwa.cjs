// Teste do PWA e do backup: manifest, service worker (offline e versão nova),
// tela ligada no treino, exportar/copiar/importar dados.
// Roda no subcaminho /ficha-de-treino/, igual ao GitHub Pages. Uso: node tests/pwa.cjs
const {chromium}=require('playwright');
const fs=require('fs');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
const treino=(id,date,start,ex,w,r)=>({id,date,start,end:start+3e6,plan:'A',name:'Treino A',note:'',items:[{ex,sets:[{w,r}]}]});
(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const base=srv.url+'/ficha-de-treino/';
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,acceptDownloads:true});
  await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:srv.url});
  // Wake Lock simulado para contar pedidos e liberações.
  await ctx.addInitScript(()=>{window.__trava={pedidos:0,soltas:0};Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{__trava.pedidos++;const t=new EventTarget();t.release=async()=>{__trava.soltas++;t.dispatchEvent(new Event('release'))};return t}}})});
  await require('./perfil.cjs')(ctx);const p=await ctx.newPage();
  const erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g|ERR_INTERNET_DISCONNECTED/.test(m.text()+(m.location().url||''))&&erros.push(m.text()+' '+(m.location().url||'')));
  try{
    // Primeira visita: o SW instala com a página já aberta (módulos carregados antes dele).
    // Sem recarregar online, a próxima abertura offline tem que funcionar: todo módulo de js/ precisa estar no PRECACHE.
    {const c0=await b.newContext({viewport:{width:360,height:740},deviceScaleFactor:1});await require('./perfil.cjs')(c0);const p0=await c0.newPage();
      await p0.goto(base+'#hoje');await p0.waitForSelector('[data-a=trocar]');
      await p0.evaluate(async()=>{const r=await navigator.serviceWorker.ready;if(r.active.state!=='activated')await new Promise(ok=>r.active.addEventListener('statechange',ok))});
      await c0.setOffline(true);await p0.reload();
      ok(await p0.waitForSelector('[data-a=trocar]',{timeout:5000}).then(()=>true,()=>false),'abre offline logo depois da primeira visita (sem recarregar online antes)');
      await c0.close();}
    const swTxt=fs.readFileSync(__dirname+'/../sw.js','utf8');
    const modulos=fs.readdirSync(__dirname+'/../js').filter(f=>f.endsWith('.js'));
    ok(modulos.every(f=>swTxt.includes("'./js/"+f+"'")),'todo arquivo de js/ está no PRECACHE ('+modulos.join(', ')+')');
    const pastas=fs.readdirSync(__dirname+'/../assets/exercicios',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name);
    ok(pastas.every(id=>swTxt.includes("'"+id+"'")),'toda ilustração de assets/exercicios está na lista do SW');

    // Manifest
    await p.goto(base+'#hoje');await p.waitForSelector('[data-a=trocar]');
    const href=await p.getAttribute('link[rel=manifest]','href');
    const r=await p.request.get(new URL(href,base).href);
    ok(r.ok(),'manifest acessível');
    const m=JSON.parse(await r.text());
    ok(m.name==='Ficha de treino'&&m.short_name==='Ficha'&&m.start_url==='./'&&m.scope==='./'&&m.display==='standalone'&&m.lang==='pt-BR'&&m.theme_color==='#111214'&&m.background_color==='#111214','manifest com nome, escopo relativo, standalone e cores');
    for(const t of ['192x192','512x512'])ok(m.icons.some(i=>i.sizes===t&&i.purpose!=='maskable'),'ícone '+t);
    ok(m.icons.some(i=>/maskable/.test(i.purpose||'')),'ícone maskable');
    for(const i of m.icons){const ri=await p.request.get(new URL(i.src,new URL(href,base)).href);ok(ri.ok()&&/png/.test(ri.headers()['content-type']),'ícone acessível: '+i.src)}
    ok((await p.request.get(new URL(await p.getAttribute('link[rel=apple-touch-icon]','href'),base).href)).ok(),'apple-touch-icon acessível');

    // Service worker
    const escopo=await p.evaluate(async()=>(await navigator.serviceWorker.ready).scope);
    ok(escopo===base,'service worker registrado no subcaminho ('+escopo+')');
    await p.reload();await p.waitForSelector('[data-a=trocar]');
    ok(await p.evaluate(()=>!!navigator.serviceWorker.controller),'service worker controla a página após recarregar');
    await ctx.setOffline(true);
    await p.reload();await p.waitForSelector('[data-a=trocar]');
    ok(true,'app abre sem internet');
    // modal de um exercício nunca aberto: a ilustração já veio na instalação
    await p.goto(base+'#exercicios');await p.waitForSelector('.lib button');
    await p.click('.lib button[data-e=agachamento]');await p.waitForSelector('#modal.on .anim-g');
    await p.waitForFunction(()=>{const i=document.querySelector('#modal .anim-g img.q1');return i&&i.complete});
    ok(await p.evaluate(()=>!document.querySelector('#modal .anim-g').classList.contains('falhou')&&[...document.querySelectorAll('#modal .anim-g img.q')].every(i=>i.naturalWidth>0)),'animação do exercício funciona offline');
    await p.keyboard.press('Escape');
    await p.goto(base+'#hoje');await p.waitForSelector('[data-a=trocar]');
    await p.click('[data-a=trocar]');await p.click('[data-a=pick][data-p=C]');await p.click('[data-a=start]');await p.waitForSelector('#w-0-0');
    // a miniatura ganha o src depois do 1º quadro (js/midia.js, soltarMiniaturas)
    await p.waitForFunction(()=>{const i=document.querySelector('.ex[data-ix="0"] .ex-mini img.q0');return i&&i.getAttribute('src')&&i.complete});
    ok(await p.evaluate(()=>document.querySelector('.ex[data-ix="0"] .ex-mini img.q0').naturalWidth>0),'treino começa offline com a miniatura do exercício');
    await p.click('[data-a=cancel]');await p.click('[data-a=ask-ok]');
    await ctx.setOffline(false);await p.evaluate(()=>{__trava.pedidos=0;__trava.soltas=0});

    // Tela ligada durante o treino
    await p.click('[data-a=trocar]');await p.click('[data-a=pick][data-p=A]');await p.click('[data-a=start]');await p.waitForSelector('#w-0-0');
    await p.waitForFunction(()=>__trava.pedidos===1);
    ok(true,'pede tela ligada ao iniciar treino');
    await p.reload();await p.waitForSelector('#w-0-0');
    await p.waitForFunction(()=>__trava.pedidos===1);
    ok(true,'pede tela ligada de novo ao abrir com treino em andamento');
    await p.click('[data-a=cancel]');await p.click('[data-a=ask-ok]');
    await p.waitForFunction(()=>__trava.soltas===1);
    ok(true,'solta a tela ao descartar o treino');

    // Exportar
    const dados={R:{plans:{A:{n:'Treino A',items:[{ex:'supino',sets:3,reps:'8-12',rest:90}]},B:{n:'Treino B',items:[]}},week:[null,'A',null,'B',null,null,null],videos:{},custom:[]},
      S:[treino('s2','2026-12-10',Date.parse('2026-12-10T10:00:00'),'supino',62.5,8),treino('s1','2026-12-08',Date.parse('2026-12-08T10:00:00'),'supino',60,10)]};
    await p.evaluate(d=>localStorage.setItem('ficha.v1',JSON.stringify(d)),dados);
    await p.goto(base+'#progresso');await p.reload();await p.waitForSelector('#backup');
    ok(await p.locator('details.hs').count()===2,'histórico com 2 treinos antes do backup');
    const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-a=bk-exp]')]);
    ok(/^ficha-de-treino-\d{4}-\d{2}-\d{2}\.json$/.test(dl.suggestedFilename()),'nome do arquivo '+dl.suggestedFilename());
    const exp=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    ok(exp.formato==='ficha-de-treino'&&exp.versao===1&&!isNaN(Date.parse(exp.exportadoEm)),'backup com formato, versão e data');
    ok(exp.dados.S.length===2&&exp.dados.S[0].items[0].sets[0].w===62.5&&Object.keys(exp.dados.R.plans).length===2,'backup traz os treinos e fichas');
    await p.click('[data-a=bk-copiar]');
    const copiado=JSON.parse(await p.evaluate(()=>navigator.clipboard.readText()));
    ok(copiado.dados.S.length===2,'Copiar JSON põe o backup na área de transferência');

    // Importar inválido
    const antes=await p.evaluate(()=>localStorage.getItem('ficha.v1'));
    for(const [nome,txt] of [['lixo.json','isso não é json {'],['errado.json',JSON.stringify({formato:'ficha-de-treino',versao:1,dados:{R:{plans:{}},S:[{id:1}]}})]]){
      await p.setInputFiles('#bk-arq',{name:nome,mimeType:'application/json',buffer:Buffer.from(txt)});
      await p.waitForSelector('#modal.on');
      ok(/Não deu para importar/.test(await p.textContent('#mbx')),'erro ao importar '+nome);
      ok(await p.locator('#mbx[role=dialog][aria-modal=true]').count()===1&&await p.waitForFunction(()=>document.querySelector('.wrap').inert,null,{timeout:2000}).then(()=>true,()=>false),'modal do backup é um diálogo com o fundo inerte');
      await p.click('#mbx [data-a=m-x]');
      ok(await p.evaluate(()=>localStorage.getItem('ficha.v1'))===antes,'dados intactos após '+nome);
    }
    ok(await p.locator('details.hs').count()===2,'histórico continua com 2 treinos');

    // Importar válido: cancelar não muda nada; confirmar substitui
    const novo={formato:'ficha-de-treino',versao:1,exportadoEm:'2026-11-01T12:00:00.000Z',dados:{R:{plans:{X:{n:'Treino X',items:[{ex:'agachamento',sets:4,reps:'6-8',rest:120}]}},week:[null,'X',null,'X',null,'X',null],videos:{},custom:[]},
      S:[treino('n3','2026-11-01',Date.parse('2026-11-01T09:00:00'),'agachamento',100,6),treino('n2','2026-10-30',Date.parse('2026-10-30T09:00:00'),'agachamento',95,7),treino('n1','2026-10-28',Date.parse('2026-10-28T09:00:00'),'agachamento',90,8)]}};
    const arq={name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(novo))};
    await p.setInputFiles('#bk-arq',arq);await p.waitForSelector('#bk-previa');
    ok((await p.textContent('#bk-previa')).trim()==='3 treinos, 1 ficha','prévia "3 treinos, 1 ficha"');
    await p.click('#mbx [data-a=m-x]');
    ok(await p.evaluate(()=>localStorage.getItem('ficha.v1'))===antes,'cancelar não muda nada');
    await p.setInputFiles('#bk-arq',arq);await p.waitForSelector('#bk-previa');
    await Promise.all([p.waitForEvent('load'),p.click('[data-a=bk-ok]')]);
    await p.waitForSelector('#backup');
    ok(await p.locator('details.hs').count()===3,'importar substitui o histórico após confirmar');
    const salvo=await p.evaluate(()=>JSON.parse(localStorage.getItem('ficha.v1')));
    ok(Object.keys(salvo.R.plans).join()==='X'&&salvo.S.length===3,'fichas e treinos do backup salvos');
    ok(await p.evaluate(()=>!!localStorage.getItem('ficha.v1.antes-importar')),'cópia de segurança dos dados anteriores');
    await p.waitForSelector('#toast.on');ok(/Dados importados/.test(await p.textContent('#toast')),'aviso de dados importados');

    // Versão nova do service worker
    srv.sobrescrever['/sw.js']=fs.readFileSync(__dirname+'/../sw.js','utf8').replace(/const VERSAO = '[^']*'/,"const VERSAO = 'teste-2'");
    await p.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).update());
    await p.waitForSelector('#atualizar.on');
    ok(/Nova versão disponível/.test(await p.textContent('#atualizar')),'aviso de nova versão');
    // aviso durante o treino não cobre a barra com o relógio e o Finalizar
    await p.goto(base+'#hoje');await p.waitForSelector('[data-a=trocar]');
    await p.click('[data-a=trocar]');await p.click('[data-a=pick][data-p=X]');await p.click('[data-a=start]');await p.waitForSelector('.bar');
    await p.evaluate(()=>scrollTo(0,600));await p.waitForTimeout(100);
    const [ra,rb]=await p.evaluate(()=>['#atualizar','.bar'].map(s=>document.querySelector(s).getBoundingClientRect().toJSON()));
    ok(ra.bottom<=rb.top,'aviso de versão não cobre a barra do treino ('+Math.round(ra.bottom)+' ≤ '+Math.round(rb.top)+')');
    await p.click('[data-a=cancel]');await p.click('[data-a=ask-ok]');
    await p.goto(base+'#progresso');await p.waitForSelector('#backup');
    await Promise.all([p.waitForEvent('load'),p.click('[data-a=sw-atualizar]')]);
    await p.waitForSelector('#backup');
    const caches=await p.evaluate(()=>caches.keys());
    const versao=fs.readFileSync(__dirname+'/../sw.js','utf8').match(/const VERSAO = '([^']*)'/)[1];
    ok(caches.some(k=>k.endsWith('teste-2'))&&!caches.some(k=>k.endsWith('-'+versao)),'atualizar troca a versão e limpa caches antigos ('+caches.join(', ')+')');
    ok(await p.locator('details.hs').count()===3,'dados intactos depois de atualizar');

    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('PWA e backup: tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
