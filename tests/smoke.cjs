// Teste de fumaça ponta a ponta: roda o fluxo principal num celular simulado.
// Uso: node tests/smoke.cjs   (falha com código 1 se algo quebrar)
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:844}});
  const erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
  try{
    await p.goto(srv.url+'/index.html#hoje');
    await p.waitForSelector('[data-a=pick]');
    ok(await p.locator('.week .dy').count()===7,'faixa da semana com 7 dias');
    await p.click('[data-a=pick][data-p=A]');await p.click('[data-a=start]');
    await p.fill('#w-0-0','60');await p.fill('#r-0-0','10');
    await p.click('.ex[data-ix="0"] tr[data-si="0"] [data-a=check]');
    ok(await p.locator('.ex[data-ix="0"] tr[data-si="0"].ok').count()===1,'série marcada como feita');
    ok(await p.locator('#rest.on').count()===1,'timer de descanso iniciou');
    await p.reload();await p.waitForSelector('#w-0-0');
    ok(await p.inputValue('#w-0-0')==='60','treino em andamento sobrevive ao recarregar');
    await p.click('[data-a=finish]');
    ok(await p.locator('#modal.on').count()===1,'resumo ao finalizar');
    await p.click('#mbx [data-a=m-x]');
    await p.goto(srv.url+'/index.html#progresso');await p.waitForSelector('#chart');
    ok(await p.locator('details.hs').count()===1,'treino aparece no histórico');
    await p.goto(srv.url+'/index.html#semana');await p.waitForSelector('#wd1');
    await p.goto(srv.url+'/index.html#exercicios');await p.waitForSelector('.lib button');
    ok(await p.locator('.lib button').count()>=30,'biblioteca carregada');
    const largura=await p.evaluate(()=>document.documentElement.scrollWidth);
    ok(largura<=390,'sem rolagem horizontal em 390px');
    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
