// Service worker da Ficha de treino.
// Suba VERSAO sempre que mudar a lista do app shell ou a lógica daqui:
// o SW novo instala, o app mostra "Nova versão disponível" e os caches antigos são apagados no activate.
const VERSAO = 'v8';
const SHELL = `ficha-shell-${VERSAO}`;   // index, css, js, manifest, ícones (stale-while-revalidate)
const ASSETS = `ficha-assets-${VERSAO}`; // tudo em assets/ (cache-first)
const FONTES = `ficha-fontes-${VERSAO}`; // Google Fonts (stale-while-revalidate)

const PRECACHE = [
  './', './index.html', './css/app.css', './css/movimento.css', './css/gestos.css', './css/par.css', './config.js',
  './js/app.js', './js/dados.js', './js/midia.js', './js/video.js', './js/pwa.js', './js/uso.js', './js/movimento.js', './js/gestos.js',
  './js/par.js', './js/progressao.js', './js/login.js', './js/coach.js', './js/anim.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/icon.svg', './icons/favicon-32.png'
];
// Ilustrações (assets/exercicios/<id>/0.svg e 1.svg, ~650 KB no total): baixadas na instalação para a
// animação funcionar offline mesmo em exercício nunca aberto. Falha numa delas não impede a instalação.
// Criou pasta nova em assets/exercicios? Inclua aqui (tests/pwa.cjs confere).
const ILUSTRACOES = ['abd-infra', 'afundo', 'agachamento', 'barra-fixa', 'crossover', 'crucifixo', 'desenvolvimento', 'elevacao-lat',
  'extensora', 'flexao', 'flexora', 'leg-press', 'mergulho', 'panturrilha', 'prancha', 'remada-baixa', 'remada-curvada', 'rosca-alt',
  'rosca-direta', 'rosca-martelo', 'stiff', 'supino', 'supino-incl-h', 'terra', 'triceps-frances', 'triceps-polia'];
const HOSTS_FONTES = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const BASE = new URL('./', self.location).href; // respeita o subcaminho do GitHub Pages

self.addEventListener('install', ev => {
  ev.waitUntil(Promise.all([
    caches.open(SHELL).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))),
    caches.open(ASSETS).then(c => Promise.allSettled(ILUSTRACOES.flatMap(id => [0, 1].map(n => c.add(`./assets/exercicios/${id}/${n}.svg`)))))
  ]));
  // Não chama skipWaiting aqui: quem decide é a pessoa, pelo aviso "atualizar".
});

self.addEventListener('activate', ev => {
  const atuais = [SHELL, ASSETS, FONTES];
  ev.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('ficha-') && !atuais.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', ev => { if (ev.data === 'pular-espera') self.skipWaiting(); });

async function staleWhileRevalidate(req, nomeCache, chave) {
  const cache = await caches.open(nomeCache);
  const salvo = await cache.match(chave || req, { ignoreSearch: true });
  const rede = fetch(req).then(r => {
    if (r && (r.ok || r.type === 'opaque')) cache.put(chave || req, r.clone());
    return r;
  }).catch(() => null);
  if (salvo) return salvo;
  const r = await rede;
  if (r) return r;
  // Sem rede e sem cache: navegação cai no index salvo.
  if (req.mode === 'navigate') {
    const idx = await cache.match('./index.html') || await cache.match('./');
    if (idx) return idx;
  }
  return Response.error();
}

async function cacheFirst(req) {
  const cache = await caches.open(ASSETS);
  const salvo = await cache.match(req);
  if (salvo) return salvo;
  const r = await fetch(req);
  if (r.ok) cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // De outros domínios, só as fontes do Google. O resto (YouTube, nuvem…) passa direto.
    if (HOSTS_FONTES.includes(url.hostname)) ev.respondWith(staleWhileRevalidate(req, FONTES));
    return;
  }
  if (!url.href.startsWith(BASE)) return;
  if (url.pathname.startsWith(new URL('assets/', BASE).pathname)) { ev.respondWith(cacheFirst(req)); return; }
  // Navegação (qualquer #rota) usa sempre a mesma entrada do index.
  const idx = new URL('./index.html', BASE).href;
  const chave = req.mode === 'navigate' && (url.href.split(/[?#]/)[0] === BASE || url.href.split(/[?#]/)[0] === idx) ? idx : undefined;
  ev.respondWith(staleWhileRevalidate(req, SHELL, chave));
});
