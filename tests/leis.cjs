// Leis de UX: Fitts (alvos ≥ 44px, ação principal na zona do polegar), Hick (poucas opções à vista),
// Doherty (com CPU 4x: pinta < 100 ms e completa < 400 ms) e frequência de uso (js/uso.js).
// Uso: node tests/leis.cjs
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const {historico,cenario,tabela}=require('./medir.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
const LIMITE_OPCOES_HOJE=6;// antes: 9 (Começar, 3 fichas, Treino livre, 4 abas)

// alvos interativos visíveis menores que 44×44 (input dentro de <label> conta a área do label)
const pequenos=p=>p.evaluate(()=>{
  const sel='button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[tabindex]:not([tabindex="-1"])';
  const fora=el=>el.closest('[hidden],[inert]')||getComputedStyle(el).visibility==='hidden';
  return[...document.querySelectorAll(sel)].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&!fora(el)}).map(el=>{
    const alvo=el.matches('input,select,textarea')&&el.closest('label')||el,r=alvo.getBoundingClientRect();
    return{w:Math.round(r.width),h:Math.round(r.height),o:(el.tagName.toLowerCase()+(el.dataset.a?'[data-a='+el.dataset.a+']':'')+(el.id?'#'+el.id:'')+' "'+(el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,24)+'"')}
  }).filter(x=>x.w<44||x.h<44).map(x=>x.o+' '+x.w+'×'+x.h)});
// opções à vista: controles visíveis dentro da tela (sem rolar), fora o modal fechado
const opcoes=p=>p.evaluate(()=>[...document.querySelectorAll('#app button,#app a[href],#app select,#app summary,nav a')].filter(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight&&!el.closest('[hidden]')}).length);

(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await ctx.route(u=>!u.href.startsWith(srv.url),r=>r.fulfill({status:200,body:''}));
  await require('./perfil.cjs')(ctx);const p=await ctx.newPage();const u=srv.url+'/index.html';
  const erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&erros.push(m.text()));
  try{
    await p.goto(u+'#hoje');
    await p.evaluate(S=>{localStorage.clear();localStorage.setItem('ficha.v1',JSON.stringify({S}))},historico(8));
    await p.reload();await p.waitForSelector('[data-a=start],[data-a=trocar]');
    const H=844;

    console.log('Fitts');
    const telas=[];
    const confere=async nome=>{const xs=await pequenos(p);telas.push(nome);ok(xs.length===0,`${nome}: nenhum alvo < 44px${xs.length?' ('+xs.join(' | ')+')':''}`)};
    // tela inicial: escolhe uma ficha para ter sempre o "Começar treino", mesmo em dia de descanso
    await p.click('[data-a=trocar]');await p.waitForSelector('#modal.on [data-a=pick]');await confere('Trocar treino (lista)');
    await p.click('[data-a=pick][data-p=A]');await p.waitForSelector('[data-a=start]');
    await confere('Treino (início)');
    const cta=await p.locator('[data-a=start]').boundingBox();
    ok(cta.y>=H/2&&cta.y+cta.height<=H,'"Começar treino" na metade de baixo da tela (topo em '+Math.round(cta.y)+'px)');
    ok(cta.height>=56&&cta.width>=390*0.85,'"Começar treino" grande ('+Math.round(cta.width)+'×'+Math.round(cta.height)+')');
    await p.evaluate(()=>scrollTo(0,0));
    ok((await p.locator('[data-a=start]').boundingBox()).y===cta.y,'"Começar treino" fica fixo ao rolar');
    console.log('Hick');
    const nHoje=await opcoes(p);
    ok(nHoje<=LIMITE_OPCOES_HOJE,`tela inicial com ${nHoje} opções à vista (limite ${LIMITE_OPCOES_HOJE}; antes eram 9)`);

    console.log('Fitts no treino');
    await p.click('[data-a=start]');await p.waitForSelector('#w-0-0');
    const acao=await p.locator('[data-a=check-cur]').boundingBox(),fin=await p.locator('[data-a=finish]').boundingBox();
    ok(acao.y>=H/2&&acao.height>=56&&acao.width>=200,'"✓ Concluir série" grande na zona do polegar ('+Math.round(acao.width)+'×'+Math.round(acao.height)+' em '+Math.round(acao.y)+'px)');
    ok(fin.y>=H/2&&fin.height>=56,'"Finalizar" na zona do polegar');
    ok(/Concluir série 1/.test(await p.textContent('[data-a=check-cur]')),'barra mostra a série da vez');
    await p.click('[data-a=check-cur]');
    ok(await p.locator('.ex[data-ix="0"] .set[data-si="0"].ok').count()===1,'✓ da barra conclui a série atual');
    ok(/Concluir série 2/.test(await p.textContent('[data-a=check-cur]')),'barra avança para a próxima série');
    ok(await p.evaluate(()=>document.activeElement.dataset.a==='check-cur'),'foco fica no ✓ da barra');
    // nada fica escondido atrás das barras fixas: o fim da página rola para cima delas
    await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));
    const [ult,barra]=await p.evaluate(()=>[document.querySelector('[data-a=cancel]').getBoundingClientRect().bottom,document.querySelector('#acao').getBoundingClientRect().top]);
    ok(ult<=barra,'último botão da página aparece acima da barra de ação ('+Math.round(ult)+' ≤ '+Math.round(barra)+')');
    await p.evaluate(()=>scrollTo(0,0));
    console.log('Hick no card do exercício');
    const nCard=await p.locator('.ex[data-ix="1"] > .row').first().locator('button,a').count();
    ok(nCard<=3,'cabeçalho do card com '+nCard+' controles (antes: miniatura, nome, Vídeo; + Série, − Série, Tirar exercício embaixo)');
    ok(await p.locator('.ex [data-a=rm-ex],.ex [data-a=add-set],.ex a[target]').count()===0,'+ Série, − Série, Vídeo e Tirar exercício ficam no menu ⋯');
    const mn='.ex[data-ix="1"] [data-a=menu]';
    await p.click(mn);
    ok(await p.getAttribute(mn,'aria-expanded')==='true'&&await p.locator('#mn-1 [data-a=add-set]').count()===1,'⋯ abre o menu (aria-expanded)');
    await confere('Treino em andamento (menu ⋯ aberto)');
    await p.click('#mn-1 [data-a=add-set]');
    ok(await p.locator('.ex[data-ix="1"] .set[data-si]').count()===4&&await p.locator('#mn-1').count()===1,'+ Série com o menu continuando aberto');
    await p.click(mn);ok(await p.locator('#mn-1').count()===0,'⋯ fecha o menu');
    await p.click('.ex[data-ix="0"] h3 [data-a=info]');await p.waitForSelector('#modal.on');await confere('Detalhe do exercício (modal)');await p.keyboard.press('Escape');

    await p.click('nav a[data-v=semana]');await p.waitForSelector('#wd1');
    ok(await p.locator('details.ficha[open]').count()===0&&await p.locator('[data-f=iex]').count()===0,'Semana: editor das fichas fechado por padrão');
    await confere('Semana');
    await p.click('[data-p=A] > summary');await p.waitForSelector('[data-p=A] [data-f=iex]');
    ok(await p.locator('[data-p=A] .it').count()>=5,'"Editar ficha" abre o editor');
    await confere('Semana (ficha aberta)');
    await p.click('[data-p=A] [data-a=add-it]');
    ok(await p.locator('details.ficha[data-p=A][open]').count()===1,'ficha continua aberta depois de editar');
    await p.click('a.bt-lib');await p.waitForSelector('.lib button');await confere('Exercícios');
    ok(await p.locator('.chips').count()===0&&await p.locator('#libm').count()===1,'Exercícios: filtro de músculo num controle só');
    await p.selectOption('#libm','Pernas');
    const nPernas=await p.locator('.lib button:not([hidden])').count();
    ok(nPernas>=5&&nPernas<await p.locator('.lib button').count(),'filtro de músculo funciona ('+nPernas+')');
    await p.selectOption('#libm','Todos');
    await p.click('nav a[data-v=coach]');await p.waitForSelector('#co-txt');await confere('Coach');
    const env=await p.locator('#co-env').boundingBox();
    ok(env.y>=H/2,'"Enviar" do coach na zona do polegar');
    await p.click('nav a[data-v=progresso]');await p.waitForSelector('#chart');
    await p.evaluate(()=>document.querySelectorAll('details.hs').forEach(d=>d.open=true));
    await confere('Progresso');
    await p.click('nav a[data-v=hoje]');await p.waitForSelector('#w-0-0');

    console.log('Frequência de uso (js/uso.js)');
    const n=await p.evaluate(async()=>{const m=await import('./js/uso.js');return{
      novo:m.nivelMovimento('modal',0),q4:m.nivelMovimento('modal',4),q5:m.nivelMovimento('modal',5),q29:m.nivelMovimento('modal',29),q30:m.nivelMovimento('modal',30),
      serie:m.nivelMovimento('serie',0),stp:m.nivelMovimento('stepper',0),freq:m.usoFrequente('aba',30),nfreq:m.usoFrequente('aba',3),
      attr:document.documentElement.dataset.movSerie,aba:document.documentElement.dataset.movAba}});
    ok(n.novo==='cheio'&&n.q4==='cheio','pouco usado: movimento cheio');
    ok(n.q5==='curto'&&n.q29==='curto','de 5 a 29 usos: movimento curto');
    ok(n.q30==='nenhum','30 usos ou mais: sem movimento');
    ok(n.serie==='nenhum'&&n.stp==='nenhum','marcar série e stepper nunca animam');
    ok(n.freq&&!n.nfreq,'usoFrequente');
    ok(n.attr==='nenhum'&&['cheio','curto','nenhum'].includes(n.aba),'<html data-mov-*> para o CSS');
    await p.waitForFunction(()=>{const u=JSON.parse(localStorage.getItem('ficha.uso')||'{}');return u.aba>=4},null,{timeout:5000}).catch(()=>{});
    const uso=await p.evaluate(()=>JSON.parse(localStorage.getItem('ficha.uso')));
    ok(uso&&uso.serie>=1&&uso.aba>=4&&uso.menu>=2,'contador salvo em ficha.uso ('+JSON.stringify(uso)+')');
    ok(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('ficha.v1')).S.length),'ficha.v1 intacto');
    // a aba mais usada abre direto; com treino em andamento, abre no treino
    await p.evaluate(()=>{localStorage.setItem('ficha.uso',JSON.stringify({'aba-progresso':40,'aba-hoje':3}))});
    await p.goto(u);await p.waitForSelector('#w-0-0');
    ok(await p.evaluate(()=>location.hash)==='#hoje','com treino em andamento, abre direto no treino');
    ok(await p.evaluate(()=>!document.querySelector('#app').classList.contains('tr')),'abre sem transição');
    await p.evaluate(()=>localStorage.removeItem('ficha.ativo'));
    await p.goto(u);await p.waitForSelector('#chart');
    ok(await p.evaluate(()=>location.hash)==='#progresso','sem treino, abre a aba mais usada (Progresso)');
    await p.evaluate(()=>localStorage.setItem('ficha.uso','[1,2'));await p.goto(u+'#hoje');await p.waitForSelector('[data-a=trocar]');
    ok(true,'ficha.uso corrompido não quebra o app');

    console.log('Limite de Doherty (CPU 4x, 51 treinos no histórico)');
    const R=await cenario(p,u);
    console.log(tabela(R));
    for(const [k,v] of Object.entries(R))ok(v.pinta<100&&v.completa<400,`${k}: pinta em ${v.pinta.toFixed(0)} ms (< 100) e completa em ${v.completa.toFixed(0)} ms (< 400)`);

    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Leis de UX: tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
