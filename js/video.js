// Player do YouTube dentro do app: lê o link salvo pelo usuário (R.videos[id]),
// mostra a miniatura com botão de play e só cria o iframe (youtube-nocookie) no toque.
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ID=/^[A-Za-z0-9_-]{11}$/;
const HOSTS=/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/i;

// "90", "90s", "1m30s", "1h2m3s" → segundos
function segundos(t){
 if(!t)return 0;t=String(t).trim();
 if(/^\d+$/.test(t))return +t;
 const m=t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
 return m&&m[0]?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0;
}

// Normaliza o texto colado em URL (aceita sem "https://").
export function paraUrl(txt){
 txt=String(txt||'').trim();if(!txt)return null;
 if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(txt))txt='https://'+txt;
 try{const u=new URL(txt);return /^https?:$/.test(u.protocol)&&u.hostname.includes('.')?u:null}catch(e){return null}
}

// Retorna {id,start,short} para links do YouTube, null se não for do YouTube,
// e {erro:true} se for do YouTube mas sem um vídeo identificável.
export function lerYouTube(txt){
 const u=paraUrl(txt);if(!u||!HOSTS.test(u.hostname))return null;
 const partes=u.pathname.split('/').filter(Boolean);let id='',short=false;
 if(/youtu\.be$/i.test(u.hostname))id=partes[0]||'';
 else if(partes[0]==='watch')id=u.searchParams.get('v')||'';
 else if(['shorts','embed','live','v'].includes(partes[0])){id=partes[1]||'';short=partes[0]==='shorts'}
 else id=u.searchParams.get('v')||'';
 if(!ID.test(id))return{erro:true};
 const start=segundos(u.searchParams.get('t')||u.searchParams.get('start')||(u.hash.match(/t=([^&]+)/)||[])[1]);
 return{id,start,short};
}

// Valida o que o usuário colou. {ok,url} para salvar ou {erro:'mensagem'}.
export function validarLink(txt){
 txt=String(txt||'').trim();
 if(!txt)return{ok:true,url:''};
 const u=paraUrl(txt);
 if(!u)return{erro:'Isso não parece um link. Copie o endereço do vídeo (botão Compartilhar) e cole aqui.'};
 const yt=lerYouTube(txt);
 if(yt&&yt.erro)return{erro:'Não achei o vídeo nesse link do YouTube. Use o link do botão Compartilhar do vídeo.'};
 if(yt){u.protocol='https:';return{ok:true,url:u.href}}
 if(u.protocol!=='https:')return{erro:'O link precisa começar com https://'};
 return{ok:true,url:u.href};
}

export const embedUrl=v=>'https://www.youtube-nocookie.com/embed/'+v.id+'?autoplay=1&playsinline=1&rel=0'+(v.start?'&start='+v.start:'');
const watchUrl=v=>'https://www.youtube.com/watch?v='+v.id+(v.start?'&t='+v.start+'s':'');
const buscaUrl=x=>'https://www.youtube.com/results?search_query='+encodeURIComponent(x.n+' execução correta');

const PLAY='<svg viewBox="0 0 68 48" aria-hidden="true"><path d="M66.5 7.7A8.6 8.6 0 0 0 60.4 1.6C55.1.2 34 .2 34 .2S12.9.2 7.6 1.6A8.6 8.6 0 0 0 1.5 7.7C.1 13 .1 24 .1 24s0 11 1.4 16.3a8.6 8.6 0 0 0 6.1 6.1C12.9 47.8 34 47.8 34 47.8s21.1 0 26.4-1.4a8.6 8.6 0 0 0 6.1-6.1C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z" fill="#ff5a1f"/><path d="M27 34.3 45 24 27 13.7z" fill="#1a0a03"/></svg>';

// Miniatura com botão play (vira iframe ao tocar).
function player(v,x){
 return `<div class="yt${v.short?' yt-short':''}"><button class="yt-capa" data-a="yt-play" data-yt="${esc(v.id)}" data-start="${v.start||0}" aria-label="Tocar vídeo de ${esc(x.n)}">
  <img src="https://img.youtube.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" data-yt-capa>${PLAY}</button></div>`;
}
export function iframe(id,start){
 if(!ID.test(String(id)))return '';
 const v={id,start:Math.max(0,Math.floor(+start||0))};
 return `<iframe src="${esc(embedUrl(v))}" title="Vídeo do YouTube" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
}

function campo(x,url,erro){
 return `<div class="row"><input id="vurl" class="sp" inputmode="url" autocomplete="off" value="${esc(url)}" placeholder="Cole aqui o link do YouTube"${erro?' aria-invalid="true" aria-describedby="verr"':''}><button data-a="save-v" data-e="${esc(x.id)}">Salvar</button></div>
 <p class="vid-err" id="verr" role="alert">${erro?esc(erro):''}</p>`;
}

// Bloco de vídeo do modal do exercício. `url` é R.videos[x.id] (pode ser vazio).
export function blocoVideo(x,url,erro){
 url=url||'';
 const yt=url&&lerYouTube(url),ok=yt&&!yt.erro;
 if(ok)return `<section class="vid" aria-label="Vídeo"><h3>Seu vídeo</h3>${player(yt,x)}
  <div class="row vid-ln"><a class="sm-t" href="${esc(watchUrl(yt))}" target="_blank" rel="noopener">Abrir no YouTube ↗</a><span class="sp"></span><a class="sm-t" href="${esc(buscaUrl(x))}" target="_blank" rel="noopener">Buscar outros ↗</a></div>
  <details class="vid-tr"${erro?' open':''}><summary>Trocar ou remover vídeo</summary>${campo(x,url,erro)}<button class="sm gh" data-a="yt-rm" data-e="${esc(x.id)}">Remover vídeo</button></details></section>`;
 // sem link salvo: o vídeo sugerido do exercício (x.yt, trazido do "Treino a dois"), com o campo pra trocar
 if(!url&&x.yt&&ID.test(x.yt)){const v={id:x.yt,start:0};return `<section class="vid" aria-label="Vídeo"><h3>Vídeo sugerido</h3>${player(v,x)}
  <div class="row vid-ln"><a class="sm-t" href="${esc(watchUrl(v))}" target="_blank" rel="noopener">Abrir no YouTube ↗</a><span class="sp"></span><a class="sm-t" href="${esc(buscaUrl(x))}" target="_blank" rel="noopener">Buscar outros ↗</a></div>
  <details class="vid-tr"${erro?" open":""}><summary>Colar outro vídeo</summary>${campo(x,url,erro)}</details></section>`}
 const ext=/^https:\/\//i.test(url)?`<p><a href="${esc(url)}" target="_blank" rel="noopener">Abrir seu vídeo salvo ↗</a></p>`:'';
 return `<section class="vid" aria-label="Vídeo"><h3>Vídeo</h3>${ext}
  <a class="bt-yt" href="${esc(buscaUrl(x))}" target="_blank" rel="noopener">Buscar vídeo no YouTube ↗</a>
  <label class="lab vid-lab" for="vurl">Achou um bom (ou o professor mandou)? Cole o link: o vídeo toca aqui dentro.</label>
  ${campo(x,url,erro)}</section>`;
}
