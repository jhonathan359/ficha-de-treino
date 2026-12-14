// Teste de fumaça ponta a ponta: roda o fluxo principal num celular simulado.
// Uso: node tests/smoke.cjs   (falha com código 1 se algo quebrar)
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};
(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:390,height:844}});
  const erros=[];p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&!/^https:\/\/raw\.githubusercontent/.test(m.location().url||'')&&erros.push(m.text()));
  // Sem rede externa: imagens remotas viram um PNG de 1px, páginas viram HTML vazio.
  const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');
  const externos=[];
  await p.route(u=>!u.href.startsWith(srv.url),r=>{const t=r.request().resourceType();externos.push(r.request().url());
    if(/free-exercise-db/.test(r.request().url())&&p.semFotos)return r.abort();
    return r.fulfill(t==='image'?{status:200,contentType:'image/png',body:PNG}:t==='document'?{status:200,contentType:'text/html',body:'<!doctype html><title>yt</title>'}:{status:200,body:''})});
  try{
    await p.goto(srv.url+'/index.html#hoje');
    await p.waitForSelector('[data-a=pick]');
    ok(await p.locator('.week .dy').count()===7,'faixa da semana com 7 dias');
    await p.click('[data-a=pick][data-p=A]');await p.click('[data-a=start]');
    ok(await p.locator('.ex[data-ix="0"] .ex-mini .anim-p img.q').count()===2,'miniatura animada no card do exercício');
    await p.click('.ex[data-ix="0"] .ex-mini');ok(await p.locator('#modal.on .anim-g').count()===1,'tocar na miniatura abre o modal');
    await p.click('#mbx [data-a=m-x]');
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
    await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('ficha.v1'));d.R.videos.crucifixo='javascript:alert(1)';localStorage.setItem('ficha.v1',JSON.stringify(d))});
    await p.reload();await p.waitForSelector('.lib button');
    await p.click('.lib button[data-e=crucifixo]');await p.waitForSelector('#modal.on .vid');
    ok(await p.locator('#modal a[href^="javascript"]').count()===0,'link salvo sem https não vira link clicável');
    await p.click('#mbx [data-a=m-x]');
    const largura=await p.evaluate(()=>document.documentElement.scrollWidth);
    ok(largura<=390,'sem rolagem horizontal em 390px');
    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
