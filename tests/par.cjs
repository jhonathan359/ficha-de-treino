// Dois aparelhos com Supabase (falso, em memória aqui no Node): login por e-mail, mesmo treino,
// "Juntos", cardio de quem termina antes, semana compartilhada, treino apagado e o coach (/api/chat).
// Uso: node tests/par.cjs
const {chromium}=require('playwright');
const servidor=require('./servidor.cjs');
const ok=(c,m)=>{if(!c)throw new Error('Falhou: '+m);console.log('  ✓ '+m)};

const CONTAS={'ele@teste.dev':'senha-ele','ela@teste.dev':'senha-ela'};
const CONFIG=`window.TREINO_CONFIG={users:[{id:'ele',nome:'Ele',pin:'1234',email:'ele@teste.dev',mode:'std'},{id:'ela',nome:'Ela',pin:'4321',email:'ela@teste.dev',mode:'base'}],
 supabase:{url:'https://falso.supabase.co',anonKey:'chave-publica'},chatEndpoint:'/api/chat'};`;
// cliente falso com a mesma forma do supabase-js que o js/par.js usa
const UMD=`window.supabase={createClient(){
 const ls=k=>JSON.parse(localStorage.getItem(k)||'null');
 const auth={async getSession(){return{data:{session:ls('falso.sb')}}},
  async signInWithPassword({email,password}){const r=await __sb('login',{email,password});if(!r)return{data:{},error:{message:'Invalid login'}};localStorage.setItem('falso.sb',JSON.stringify(r));return{data:{user:r.user,session:r},error:null}},
  async signOut(){localStorage.removeItem('falso.sb')}};
 const from=t=>({select:()=>({range:async(a,b)=>({data:(await __sb('select',{t})).slice(a,b+1),error:null})}),upsert:async row=>{await __sb('upsert',{t,row});return{error:null}}});
 const H=[];window.__sbRT=(t,row)=>H.forEach(h=>h.t===t&&h.f({new:row}));
 const channel=()=>{const c={on(ev,f,cb){H.push({t:f.table,f:cb});return c},subscribe(){return c}};return c};
 return{auth,from,channel,storage:{from:()=>({async upload(){return{error:null}},getPublicUrl:p=>({data:{publicUrl:'https://falso.supabase.co/v/'+p}})})}};
}};`;

(async()=>{
  const srv=await servidor();const b=await chromium.launch();
  const banco={logs:new Map(),cfg:new Map()},paginas=[],erros=[],chat=[];
  const novo=async()=>{
    const ctx=await b.newContext({viewport:{width:390,height:844}});
    await ctx.route(u=>!u.href.startsWith(srv.url),r=>{const u=r.request().url();
      if(/cdn\.jsdelivr\.net\/npm\/@supabase/.test(u))return r.fulfill({status:200,contentType:'text/javascript',body:UMD});
      return r.fulfill({status:200,body:''})});
    await ctx.route(srv.url+'/config.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:CONFIG}));
    await ctx.route(srv.url+'/api/chat',async r=>{chat.push({auth:r.request().headers().authorization,body:JSON.parse(r.request().postData())});
      r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({text:'Faz **3 × 10** com calma.\n- aquece antes'})})});
    const est={offline:false};
    await ctx.exposeFunction('__sb',async(op,a)=>{
      if(est.offline)throw new Error('sem internet');
      if(op==='login'){const ok=CONTAS[a.email]===a.password;return ok?{access_token:'tok-'+a.email.split('@')[0],user:{email:a.email}}:null}
      if(op==='select')return[...banco[a.t].values()];
      if(op==='upsert'){banco[a.t].set(a.row.id,JSON.parse(JSON.stringify(a.row)));
        for(const p of paginas)p.evaluate(([t,row])=>window.__sbRT&&window.__sbRT(t,row),[a.t,a.row]).catch(()=>{});return true}
    });
    const p=await ctx.newPage();p.est=est;paginas.push(p);
    p.on('pageerror',e=>erros.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts\.g/.test(m.text())&&erros.push(m.text()));
    return p;
  };
  const entrar=async(p,email,senha)=>{await p.goto(srv.url+'/index.html#hoje');await p.waitForSelector('#lg-em');await p.fill('#lg-em',email);await p.fill('#lg-se',senha);await p.click('.lg-form [type=submit]')};
  const ate=(p,fn,arg,ms=6000)=>p.waitForFunction(fn,arg,{timeout:ms}).then(()=>true,()=>false);
  try{
    const A=await novo(),B=await novo();
    console.log('Login');
    await entrar(B,'ela@teste.dev','errada');
    ok(await ate(B,()=>/não batem/.test(document.querySelector('#lg-msg').textContent)),'senha errada mostra aviso e não entra');
    await B.fill('#lg-se','senha-ela');await B.click('.lg-form [type=submit]');await B.waitForSelector('[data-a=trocar]');
    // o Ele já usava o app antes (versão de uma pessoa): exercício próprio e vídeo salvos só no aparelho dele
    await A.goto(srv.url+'/index.html#hoje');await A.evaluate(()=>localStorage.setItem('ficha.v1',JSON.stringify({R:{week:[null,'A','B','C','A','B',null],videos:{supino:'https://youtu.be/dQw4w9WgXcQ'},custom:[{id:'c-1',n:'Pulldown corda',m:'Costas',eq:'Polia',s:[],e:[]}]},S:[]})));
    await entrar(A,'ele@teste.dev','senha-ele');await A.waitForSelector('[data-a=trocar]');
    ok(await ate(B,()=>{const p=JSON.parse(localStorage.getItem('ficha.par'));return p&&p.custom.some(x=>x.id==='c-1')&&p.videos.supino}),'exercício próprio e vídeo da versão antiga chegam no aparelho dela');
    ok(await ate(A,()=>{const p=JSON.parse(localStorage.getItem('ficha.par'));return p&&p.custom.some(x=>x.id==='c-1')}),'e continuam no aparelho dele');
    ok(await A.evaluate(()=>JSON.parse(localStorage.getItem('ficha.perfil')))==='ele'&&await B.evaluate(()=>JSON.parse(localStorage.getItem('ficha.perfil')))==='ela','cada aparelho entra no perfil do e-mail');
    ok(await ate(A,()=>/nuvem/.test(document.querySelector('#sync').textContent)),'topo mostra "Salvo na nuvem"');

    console.log('Mesmo treino');
    await A.click('[data-a=trocar]');await A.click('[data-a=pick][data-p=B]');await A.click('[data-a=start]');await A.waitForSelector('#w-0-0');
    await A.fill('#w-0-0','40');await A.click('[data-a=check-cur]');
    ok(await ate(B,()=>document.querySelector('[data-a=start][data-p=B]')&&/Ele: 1\/\d+ séries/.test(document.querySelector('.hero').textContent)),'quem chega depois cai no treino que o outro começou e vê o progresso dele');
    await B.click('[data-a=start]');await B.waitForSelector('#w-0-0');
    ok(/Juntos: Ele faz 4 ×/.test(await B.textContent('.ex[data-ix="0"] .duo')),'card mostra o que o outro faz na mesma máquina');
    ok(await B.locator('.ex[data-ix="0"] .set[data-si]').count()===2,'iniciante com menos séries no mesmo exercício');
    await A.click('[data-a=check-cur]');
    ok(await ate(B,()=>/Ele: 2\/\d+ séries/.test(document.querySelector('#bpg').textContent)),'barra do treino acompanha o outro em tempo real');

    console.log('Cardio de quem termina antes');
    await B.fill('#w-0-0','10');await B.click('[data-a=check-cur]');await B.click('[data-a=finish]');await B.waitForSelector('#mbx .resumo');await B.click('#mbx [data-a=m-x]');
    ok(await ate(B,()=>/Cardio até Ele terminar/.test(document.querySelector('#app').textContent)&&document.querySelector('[data-a=cardio-go]')),'terminou antes: tela oferece cardio até o outro terminar');
    await B.selectOption('#ctipo','bike');await B.click('[data-a=cardio-go]');await B.waitForSelector('#cclk');
    ok(/Bicicleta/.test(await B.textContent('.hero')),'cardio começa com o tipo escolhido');
    await A.click('[data-a=finish]');await A.waitForSelector('#mbx .resumo');await A.click('#mbx [data-a=m-x]');
    ok(await ate(B,()=>/Ele terminou/.test(document.querySelector('#cmate').textContent)),'quando o outro termina, o cardio avisa');
    await B.click('[data-a=cardio-fim]');
    ok(await ate(B,()=>document.querySelector('[data-a=start],[data-a=trocar]')&&/de cardio/.test(document.querySelector('#app').textContent)),'cardio fechado aparece nos últimos treinos');
    const sB=[...banco.logs.values()].find(r=>r.profile==='ela'&&r.data.items);
    ok(sB&&sB.data.cardio&&sB.data.cardio.en>sB.data.cardio.st&&sB.data.cardio.type==='bike','cardio salvo no treino dela na nuvem');
    ok([...banco.logs.values()].some(r=>r.profile==='ele'&&r.data.items&&r.data.plan==='B'),'treino dele salvo na nuvem (logs)');
    ok(banco.logs.get('ativo_ele')&&banco.logs.get('ativo_ele').data.a===null,'treino em andamento limpo depois de finalizar');

    console.log('Plano e histórico');
    await B.goto(srv.url+'/index.html#semana');await B.waitForSelector('#wd0');
    await A.goto(srv.url+'/index.html#semana');await A.waitForSelector('#wd0');await A.selectOption('#wd0','C');
    ok(await ate(B,()=>document.querySelector('#wd0').value==='C'),'semana é dos dois: muda num aparelho, aparece no outro');
    await A.click('[data-a=ed-p][data-u=ela]');await A.click('[data-p=A] > summary');await A.waitForSelector('[data-p=A] [data-f=isets]');
    await A.fill('[data-p=A] .it[data-ix="0"] [data-f=isets]','4');await A.waitForTimeout(1100);
    ok(banco.cfg.get('plan_ela')&&banco.cfg.get('plan_ela').data.plans.A.items[0].sets===4,'dá pra editar a ficha do outro (vai pra nuvem como plan_ela)');
    ok(await ate(B,()=>JSON.parse(localStorage.getItem('ficha.v1')).R.plans.A.items[0].sets===4),'a ficha editada chega no aparelho dela');
    await A.goto(srv.url+'/index.html#progresso');await A.waitForSelector('#conta');
    ok(/Ela treinou 1 dia/.test(await A.textContent('#conta')),'Progresso mostra a semana do outro');
    const idA=[...banco.logs.values()].find(r=>r.profile==='ele'&&r.data.items).id;
    await A.evaluate(()=>document.querySelectorAll('details.hs').forEach(d=>d.open=true));
    await A.click(`[data-a=del-s][data-s="${idA}"]`);await A.click('[data-a=ask-ok]');
    ok(await ate(A,id=>true,idA)&&banco.logs.get(idA).data.del===true,'treino apagado vira marca de apagado na nuvem');
    await A.reload();await A.waitForSelector('#app .card');
    ok(await A.evaluate(id=>!JSON.parse(localStorage.getItem('ficha.v1')).S.some(s=>s.id===id),idA),'depois de recarregar, o treino apagado não volta');

    console.log('Coach');
    await A.goto(srv.url+'/index.html#coach');await A.waitForSelector('#co-txt');
    await A.fill('#co-txt','Posso trocar o agachamento?');await A.press('#co-txt','Enter');
    ok(await ate(A,()=>document.querySelector('#chat .msg.a b')&&document.querySelector('#chat .msg.a li')),'resposta do coach com negrito e lista');
    ok(chat[0].auth==='Bearer tok-ele','coach manda o token do login');
    ok(/FICHAS:/.test(chat[0].body.system)&&/Ela \(iniciante/.test(chat[0].body.system)&&chat[0].body.messages.at(-1).content==='Posso trocar o agachamento?','coach recebe as fichas dos dois e a pergunta');
    await A.reload();await A.waitForSelector('#chat .msg.u');
    ok(await A.locator('#chat .msg').count()===2,'conversa fica salva no aparelho');

    console.log('Sem internet');
    await A.goto(srv.url+'/index.html#hoje');await A.waitForSelector('[data-a=trocar]');
    await A.click('[data-a=trocar]');await A.click('[data-a=pick][data-p=C]');await A.click('[data-a=start]');await A.waitForSelector('#w-0-0');
    await A.fill('#w-0-0','50');await A.click('[data-a=check-cur]');
    ok(await ate(A,()=>true)&&await new Promise(r=>setTimeout(r,2200)).then(()=>banco.logs.get('ativo_ele').data.a&&banco.logs.get('ativo_ele').data.a.plan==='C'),'treino em andamento subiu pra nuvem');
    A.est.offline=true;
    await A.click('[data-a=finish]');await A.waitForSelector('#mbx .resumo');await A.click('#mbx [data-a=m-x]');
    ok(await A.evaluate(()=>JSON.parse(localStorage.getItem('ficha.fila')||'[]').some(x=>x.id==='ativo_ele')),'sem internet, a gravação fica na fila do aparelho');
    await A.goto(srv.url+'/index.html#progresso');await A.waitForSelector('#app .card');
    const idC=await A.evaluate(()=>JSON.parse(localStorage.getItem('ficha.v1')).S[0].id);
    await A.evaluate(()=>document.querySelectorAll('details.hs').forEach(d=>d.open=true));
    await A.click(`[data-a=del-s][data-s="${idC}"]`);await A.click('[data-a=ask-ok]');
    A.est.offline=false;await A.reload();await A.waitForSelector('#app .card');
    await A.goto(srv.url+'/index.html#hoje');await A.waitForSelector('[data-a=start],[data-a=trocar]');
    ok(await A.locator('#w-0-0').count()===0,'treino finalizado offline não volta como "em andamento"');
    ok(await ate(A,()=>true)&&await new Promise(r=>setTimeout(r,800)).then(()=>banco.logs.get('ativo_ele').data.a===null),'na volta da internet, a nuvem fica sabendo que acabou');
    ok(await A.evaluate(id=>!JSON.parse(localStorage.getItem('ficha.v1')).S.some(s=>s.id===id),idC)&&(!banco.logs.get(idC)||banco.logs.get(idC).data.del),'treino apagado offline não volta');
    ok(await A.evaluate(()=>JSON.parse(localStorage.getItem('ficha.fila')||'[]').length===0),'fila esvaziou');

    console.log('Sair');
    await A.goto(srv.url+'/index.html#progresso');await A.click('#conta [data-a=sair]');await A.click('[data-a=ask-ok]');
    await A.waitForSelector('#lg-em');
    ok(await A.evaluate(()=>!localStorage.getItem('falso.sb')&&!localStorage.getItem('ficha.perfil')),'Sair encerra a sessão e volta pro login');
    ok(erros.length===0,'sem erros de console ('+erros.join(' | ')+')');
    console.log('Casal: tudo certo.');
  }catch(e){console.error(e.message);process.exitCode=1}
  finally{await b.close();srv.fechar()}
})();
