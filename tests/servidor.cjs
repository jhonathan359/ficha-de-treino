// Servidor estático mínimo para os testes (sem dependências).
const http=require('http'),fs=require('fs'),path=require('path');
const raiz=path.resolve(__dirname,'..');
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'};
module.exports=()=>new Promise(ok=>{
  const sobrescrever={}; // caminho -> conteúdo (testes simulam versão nova de um arquivo)
  const s=http.createServer((req,res)=>{
    let p=decodeURIComponent(req.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
    if(p.startsWith('/ficha-de-treino/'))p=p.slice(16); // imita o subcaminho do GitHub Pages
    if(sobrescrever[p]!=null){res.writeHead(200,{'Content-Type':tipos[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});return res.end(sobrescrever[p])}
    const f=path.join(raiz,p);
    if(!f.startsWith(raiz)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('404')}
    res.writeHead(200,{'Content-Type':tipos[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
  }).listen(0,'127.0.0.1',()=>ok({url:'http://127.0.0.1:'+s.address().port,fechar:()=>s.close(),sobrescrever}));
});
