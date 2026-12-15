// Medição do Limite de Doherty: tempo do clique até o próximo quadro pintado ("pinta")
// e até a página ficar ociosa de novo ("completa"), com a CPU 4x mais lenta (CDP).
// Usado por tests/leis.cjs. Também serve para medir uma versão antiga do app:
//   node -e "require('./tests/medir.cjs').rodar('http://localhost:8080/index.html')"
const DIA=864e5;
const EXS=['supino','supino-incl-h','crucifixo','triceps-polia','elevacao-lat','desenvolvimento','agachamento','leg-press','remada-curvada','puxada','rosca-direta','stiff'];

// 50 treinos de histórico, do mais novo para o mais antigo (formato salvo em ficha.v1)
function historico(n=50){
  const S=[],hoje=Date.now();
  for(let k=0;k<n;k++){
    const start=hoje-(k+1)*2*DIA,d=new Date(start),pad=x=>String(x).padStart(2,'0');
    const date=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    const items=EXS.slice(k%3*2,k%3*2+6).map((ex,j)=>({ex,sets:[0,1,2,3].map(s=>({w:40+j*5+Math.round((n-k)/2)*2.5,r:8+((k+s)%5)}))}));
    S.push({id:'h'+k,date,start,end:start+55*60e3,plan:'A',name:'Treino A · Peito, ombro e tríceps',note:k%7?'':'Pegou bem.',items});
  }
  return S;
}
// treino em andamento com 6 exercícios de 3 séries
const ativo=()=>({id:'s'+Date.now(),plan:'A',name:'Treino A · Peito, ombro e tríceps',start:Date.now()-20*60e3,note:'',
  items:EXS.slice(0,6).map(ex=>({ex,target:3,reps:'8-12',rest:90,sets:[0,1,2].map(()=>({w:'',r:'',done:false}))}))});

// clica dentro da página e mede: sync (handler), pinta (quadro depois do estado pronto) e completa (próxima ociosidade)
const medir=(p,sel,pronto='true')=>p.evaluate(([sel,pronto])=>new Promise(res=>{
  const ok=new Function('return ('+pronto+')');
  const el=document.querySelector(sel);if(!el)return res({erro:'não achei '+sel});
  const t0=performance.now();el.click();const sync=performance.now()-t0;
  const fr=()=>{if(!ok())return requestAnimationFrame(fr);
    setTimeout(()=>{const pinta=performance.now()-t0;requestIdleCallback(()=>res({sync,pinta,completa:performance.now()-t0}),{timeout:3000})},0)};
  requestAnimationFrame(fr);
}),[sel,pronto]);

// cenário completo: devolve {acao:{sync,pinta,completa}} (mediana de `vezes` rodadas quando dá pra repetir)
async function cenario(p,url,{vezes=3}={}){
  const cdp=await p.context().newCDPSession(p);
  await p.goto(url+'#hoje');
  await p.evaluate(([S,A])=>{localStorage.clear();localStorage.setItem('ficha.v1',JSON.stringify({S}));localStorage.setItem('ficha.ativo',JSON.stringify(A))},[historico(),ativo()]);
  await p.goto(url+'#hoje');await p.reload();await p.waitForSelector('#w-0-0');await p.waitForTimeout(300);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  const R={},med=a=>{const s=a.slice().sort((x,y)=>x.pinta-y.pinta);return s[Math.floor(s.length/2)]};
  const vez=async(nome,fn)=>{const rs=[];for(let k=0;k<vezes;k++){const r=await fn(k);if(r.erro)throw new Error(nome+': '+r.erro);rs.push(r);await p.waitForTimeout(80)}R[nome]=med(rs)};
  const serie=(ix,si)=>`.ex[data-ix="${ix}"] .set[data-si="${si}"]`;
  // marcar série (a carga vem do histórico; desmarca entre as rodadas)
  await vez('marcar série',async k=>{const r=await medir(p,serie(0,0)+' [data-a=check]',`document.querySelector('${serie(0,0)}.ok')`);
    await medir(p,serie(0,0)+' [data-a=check]',`!document.querySelector('${serie(0,0)}.ok')`);return r});
  await vez('stepper +',()=>medir(p,serie(0,0)+' [data-a=step][data-k=w][data-d="1"]'));
  await vez('abrir modal',async()=>{const r=await medir(p,'.ex[data-ix="1"] h3 [data-a=info]',`document.querySelector('#modal.on')`);await p.keyboard.press('Escape');return r});
  await vez('trocar aba',async()=>{const r=await medir(p,'nav a[data-v=semana]',`location.hash==='#semana'&&document.querySelector('#wd1')`);
    await medir(p,'nav a[data-v=hoje]',`document.querySelector('#w-0-0')`);return r});
  // finalizar (uma vez só: precisa de série feita)
  await medir(p,serie(0,0)+' [data-a=check]',`document.querySelector('${serie(0,0)}.ok')`);
  R['finalizar']=await medir(p,'[data-a=finish]',`document.querySelector('#modal.on')`);
  await p.keyboard.press('Escape');
  await vez('abrir Progresso (51 treinos)',async()=>{const r=await medir(p,'nav a[data-v=progresso]',`location.hash==='#progresso'&&document.querySelector('#chart')`);
    await medir(p,'nav a[data-v=semana]',`location.hash==='#semana'`);return r});
  // começar treino: sem treino em andamento, escolhe a ficha A e toca em "Começar treino"
  // (CPU normal para recarregar; 4x só no clique medido)
  await vez('começar treino',async()=>{
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    await p.evaluate(()=>localStorage.removeItem('ficha.ativo'));
    await p.goto(url+'#hoje');await p.reload();await p.waitForSelector('[data-a=trocar]');
    await p.click('[data-a=trocar]');await p.waitForSelector('#modal.on [data-a=pick][data-p=A]');
    await p.click('[data-a=pick][data-p=A]');await p.waitForSelector('[data-a=start][data-p=A]');
    await p.waitForFunction(()=>!document.querySelector('#modal.on'));await p.waitForTimeout(300);
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    return medir(p,'[data-a=start]','document.querySelector(\'#app .bar\')');
  });
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  return R;
}
const tabela=R=>Object.entries(R).map(([k,v])=>`  ${k.padEnd(30)} pinta ${v.pinta.toFixed(0).padStart(4)} ms · completa ${v.completa.toFixed(0).padStart(4)} ms · handler ${v.sync.toFixed(1)} ms`).join('\n');
async function rodar(url){
  const {chromium}=require('playwright');const b=await chromium.launch();
  try{const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});await require('./perfil.cjs')(p);
    await p.route(u=>!u.href.startsWith(new URL(url).origin),r=>r.fulfill({status:200,body:''}));
    console.log(tabela(await cenario(p,url)))}finally{await b.close()}
}
module.exports={historico,ativo,medir,cenario,tabela,rodar};
