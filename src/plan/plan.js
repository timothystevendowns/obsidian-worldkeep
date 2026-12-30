/* Worldkeep's town maps: a picture to zoom into with pins on it, from a wb-map block in a note. Runs in the plugin, and on the published site from publish.js. */
(function(){'use strict';
const CSS=`*{box-sizing:border-box}
:host{all:initial;--a:var(--interactive-accent,#71bf98);--on:var(--text-on-accent,#14201a);--t:var(--text-normal,#ddd);--l:var(--background-modifier-border,#3a3a3a);--over:color-mix(in srgb,var(--background-primary,#1e1e1e) 78%,transparent);display:block;position:relative;width:100%;aspect-ratio:var(--shape,1);max-height:86vh;margin:0 0 1em;overflow:hidden;border-radius:8px;background:var(--background-secondary,#262626);color:var(--t);font:14px/1.4 var(--font-interface,-apple-system,system-ui,sans-serif);user-select:none;-webkit-user-select:none}
:host(.full){position:fixed;inset:0;z-index:9999;max-height:none;height:100dvh;aspect-ratio:auto;margin:0;border-radius:0}
#view{position:absolute;inset:0;cursor:grab;outline:none;touch-action:pan-y}#view.live{touch-action:none}#view.drag{cursor:grabbing}#view.aim{cursor:crosshair}
img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;pointer-events:none}
.pin{position:absolute;left:0;top:0;width:0;height:0;color:#fff1d6;text-decoration:none;cursor:pointer}.pin svg{position:absolute;left:-10px;top:-26px;width:20px;height:26.7px;overflow:visible;filter:drop-shadow(0 1px 1.5px #000a)}
.pin span{position:absolute;left:12px;top:-25px;white-space:nowrap;font:600 14px/1.3 var(--wb-title,var(--font-interface,inherit));color:#fff;text-shadow:0 0 3px #000,0 0 5px #000,0 1px 2px #000}.pin.left span{left:auto;right:12px}
.pin.bare span{display:none}.pin.bare:hover span,.pin.bare:focus-visible span{display:block}.pin:hover,.pin:focus-visible{z-index:2;color:var(--a);outline:none}.pin.plain{cursor:default}.pin.lost{opacity:.55}.aim .pin{pointer-events:none}
#tools{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px;z-index:3}
button{display:grid;place-items:center;width:32px;height:32px;padding:0;border:1px solid var(--l);border-radius:8px;background:var(--over);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:var(--t);font:inherit;cursor:pointer}button:hover{border-color:var(--a)}button:focus-visible{outline:2px solid var(--a);outline-offset:1px}button svg{width:14px;height:14px}
#say{position:absolute;left:10px;bottom:10px;z-index:3;display:none;padding:6px 10px;border:1px solid var(--l);border-radius:8px;background:var(--over);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}#say.on{display:block}`;
// Turns written HTML into elements, without anything in it that could run. In a drawing, it is read as part of a drawing.
const parsed=(html,svg)=>{const b=new DOMParser().parseFromString(svg?'<body><svg>'+html+'</svg>':'<body>'+html,'text/html').body;b.querySelectorAll('script,iframe,object,embed,base,meta,link,form,animate,set').forEach(e=>e.remove());
 b.querySelectorAll('*').forEach(e=>{for(const a of [...e.attributes])if(/^on/i.test(a.name)||/^(href|src|xlink:href|action|formaction)$/i.test(a.name)&&/^(javascript|vbscript|data:text)/i.test(a.value.replace(/[^!-~]/g,'')))e.removeAttribute(a.name)});return[...(svg?b.firstChild:b).childNodes]};
const pour=(el,html)=>{el.replaceChildren(...parsed(html,el.namespaceURI==='http://www.w3.org/2000/svg'));return el};
const icon=d=>`<svg viewBox="0 0 14 14" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const PIN='<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 .8A5.2 5.2 0 0 0 .8 6C.8 9.8 6 15.4 6 15.4S11.2 9.8 11.2 6A5.2 5.2 0 0 0 6 .8Z" fill="currentColor" stroke="#1b1b1b" stroke-width=".7"/><circle cx="6" cy="6" r="1.9" fill="#1b1b1b"/></svg>';
const last=p=>p.slice(p.lastIndexOf('/')+1);
// A block: the picture on its first line, then a line for each pin: how far across, how far down, and its note or name.
function parse(text){const D={map:'',pins:[]};for(const l of text.split('\n')){const s=l.trim();if(!s)continue;const m=s.match(/^([\d.]+)[ ,]+([\d.]+)\s+(.+)$/);
  if(m){const k=m[3].match(/^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/);D.pins.push({u:+m[1],v:+m[2],p:k?k[1]:null,n:k?k[2]||last(k[1]):m[3]})}else if(!D.map)D.map=s.replace(/^!?\[\[|\]\]$/g,'').replace(/\|.*$/,'')}return D}
const num=x=>String(Math.round(x*1e5)/1e5);
const write=D=>[D.map,...D.pins.map(p=>`${num(p.u)} ${num(p.v)} ${p.p?`[[${p.p}${p.n&&p.n!==last(p.p)?'|'+p.n:''}]]`:p.n}`)].join('\n');
// env: picture (its address), href(path), open(path, event), hover(path, event, element), there(path), menu({pin, u, v}, event), moved(pin, u, v), back (a view to go back to), kept(view).
function mount(host,D,env){const root=host.shadowRoot||host.attachShadow({mode:'open'});pour(root,`<style>${CSS}</style><div id="view" tabindex="0" aria-label="Map"></div><div id="tools"><button id="full" title="Full screen" aria-label="Full screen">${icon('M8.500 5.500l4-4M9 1.500h3.500V5M5.500 8.500l-4 4M5 12.500H1.500V9')}</button><button id="in" title="Zoom in" aria-label="Zoom in">${icon('M7 2v10M2 7h10')}</button><button id="out" title="Zoom out" aria-label="Zoom out">${icon('M2 7h10')}</button></div><div id="say" role="status"></div>`);
  const $=i=>root.getElementById(i),view=$('view'),img=new Image,say=$('say');let W=1,H=1,w=0,h=0,k=0,x=0,y=0,aim=null,hint=0;img.alt='';img.draggable=false;view.append(img);
  const tell=(t,ms)=>{window.clearTimeout(hint);say.textContent=t||'';say.classList.toggle('on',!!t);if(ms)hint=window.setTimeout(()=>tell(),ms)};
  const make=p=>{const a=document.createElement('a'),ok=p.p&&(!env.there||env.there(p.p));a.className='pin'+(p.p?ok?'':' lost':' plain');pour(a,PIN);const s=document.createElement('span');s.textContent=p.n;a.append(s);if(ok){a.href=env.href(p.p);a.onmouseover=e=>env.hover&&env.hover(p.p,e,a)}
    a.onclick=e=>{e.preventDefault();e.stopPropagation();if(ok&&!moved)env.open(p.p,e)};a.oncontextmenu=e=>{if(!env.menu)return;e.preventDefault();e.stopPropagation();env.menu({pin:p,u:p.u,v:p.v},e)};a.draggable=false;view.append(a);return{p,a,s,w:0}};
  const pins=D.pins.map(make);const least=()=>Math.min(w/W,h/H),most=()=>Math.max(8*least(),2);
  const lay=()=>{if(!w||!k)return;k=Math.max(least(),Math.min(most(),k));const cw=W*k,ch=H*k;x=cw<=w?(w-cw)/2:Math.max(w-cw,Math.min(0,x));y=ch<=h?(h-ch)/2:Math.max(h-ch,Math.min(0,y));img.style.transform=`translate(${x}px,${y}px) scale(${k})`;
    const at=pins.map(o=>{const X=x+o.p.u*cw,Y=y+o.p.v*ch;o.a.style.transform=`translate(${X}px,${Y}px)`;return{o,X,Y}}),full=at.map(({X,Y})=>[X-10,Y-27,X+10,Y]);
    // A name is only written where it covers no pin and no other name. The rest show under the pointer.
    for(const[i,{o,X,Y}]of at.entries()){o.w=o.w||o.s.offsetWidth;const free=b=>b[0]>=2&&b[2]<=w-2&&!full.some((c,j)=>j!==i&&b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]),r=[X+12,Y-25,X+13+o.w,Y-7],l=[X-13-o.w,Y-25,X-12,Y-7],b=free(r)?r:free(l)?l:null;o.a.classList.toggle('bare',!b);o.a.classList.toggle('left',b===l||!b&&X>w/2);if(b)full.push(b)}
    env.kept&&env.kept({k:k/least(),u:(w/2-x)/cw,v:(h/2-y)/ch})};
  const zoom=(f,X=w/2,Y=h/2)=>{const was=k;k=Math.max(least(),Math.min(most(),k*f));x=X-(X-x)*k/was;y=Y-(Y-y)*k/was;lay()};
  const size=()=>{const nw=view.clientWidth,nh=view.clientHeight;if(!nw||!nh||W===1)return;const u=k?(w/2-x)/(W*k):.5,v=k?(h/2-y)/(H*k):.5,z=k?k/least():1;w=nw;h=nh;k=least()*z;x=w/2-u*W*k;y=h/2-v*H*k;lay()};
  img.onload=()=>{W=img.naturalWidth;H=img.naturalHeight;host.style.setProperty('--shape',`${W}/${H}`);size();const b=env.back;if(b){k=least()*b.k;x=w/2-b.u*W*k;y=h/2-b.v*H*k;lay()}};img.onerror=()=>tell('The picture of this map is missing.');img.src=env.picture;
  const fresh=()=>{pins.forEach(o=>o.w=0);lay()};document.fonts&&document.fonts.ready.then(fresh);new ResizeObserver(size).observe(view);
  const spot=e=>{const r=view.getBoundingClientRect();return[(e.clientX-r.left-x)/(W*k),(e.clientY-r.top-y)/(H*k)]},place=e=>{const r=view.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  // In a page that scrolls, the wheel only zooms once the map has been clicked, or with a pinch.
  let live=false;const wake=on=>{live=on;view.classList.toggle('live',on)};view.addEventListener('wheel',e=>{if(!live&&!e.ctrlKey&&!host.classList.contains('full')){tell('Click the map, then scroll to zoom.',1600);return}e.preventDefault();tell();zoom(Math.exp(-e.deltaY*(e.ctrlKey?.012:.0022)*(e.deltaMode?16:1)),...place(e))},{passive:false});
  view.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))wake(false)});
  const fingers=new Map;let moved=false,gap=0;
  view.addEventListener('pointerdown',e=>{if(e.button)return;moved=false;wake(true);fingers.set(e.pointerId,place(e))});
  view.addEventListener('pointermove',e=>{if(aim){const r=place(e);if(aim.o)aim.o.a.style.transform=`translate(${r[0]}px,${r[1]}px)`}const was=fingers.get(e.pointerId);if(!was)return;const now=place(e);if(!moved&&Math.hypot(now[0]-was[0],now[1]-was[1])<4)return;
    if(!moved){moved=true;view.setPointerCapture(e.pointerId);view.classList.add('drag')}fingers.set(e.pointerId,now);if(fingers.size===1){x+=now[0]-was[0];y+=now[1]-was[1];lay()}else{const[a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)zoom(d/gap,(a[0]+b[0])/2,(a[1]+b[1])/2);gap=d}});
  const up=e=>{fingers.delete(e.pointerId);gap=0;view.classList.remove('drag');if(moved)window.setTimeout(()=>{moved=false},0)};view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
  view.addEventListener('click',e=>{if(!aim||moved)return;const[u,v]=spot(e);if(u<0||u>1||v<0||v>1)return;const f=aim.done;stop();f(u,v)});
  view.addEventListener('dblclick',e=>{if(!aim)zoom(2,...place(e))});view.addEventListener('contextmenu',e=>{if(!env.menu||aim)return;const[u,v]=spot(e);if(u<0||u>1||v<0||v>1)return;e.preventDefault();env.menu({pin:null,u,v},e)});
  const stop=()=>{aim=null;view.classList.remove('aim');tell();lay()};
  view.addEventListener('keydown',e=>{const s={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];if(e.key==='Escape'&&aim)stop();else if(e.key==='Escape'&&host.classList.contains('full'))full();else if(s){x+=s[0];y+=s[1];lay()}else if(e.key==='+'||e.key==='=')zoom(1.4);else if(e.key==='-')zoom(1/1.4);else return;e.preventDefault();e.stopPropagation()});
  const full=()=>{const on=host.classList.toggle('full');$('full').title=on?'Leave full screen':'Full screen';$('full').setAttribute('aria-label',$('full').title);if(on)try{const q=host.requestFullscreen();q&&q.catch(()=>{})}catch{}else if(document.fullscreenElement===host)document.exitFullscreen()};
  host.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement!==host)host.classList.remove('full')});$('full').onclick=full;$('in').onclick=()=>zoom(1.6);$('out').onclick=()=>zoom(1/1.6);
  // Waits for a click on the map. With a pin, that pin follows the pointer.
  host.plan={dress:fresh,ask(words,pin,done){aim={o:pins.find(o=>o.p===pin),done};view.classList.add('aim');tell(words);view.focus({preventScroll:true})},get state(){return{k:k/least(),names:pins.filter(o=>!o.a.classList.contains('bare')).length,pins:pins.length,ok:!!img.naturalWidth}},zoom,D}}
window.WorldkeepPlan={parse,write,mount};
// On the site: a map wherever a page has a block for one. Publish swaps pages without reloading, so keep watching.
const site=window.siteInfo;if(!site)return;
const enc=p=>p.split('/').map(encodeURIComponent).join('/'),plus=p=>encodeURI(p).replace(/%20/g,'+').replace(/[?#&]/g,encodeURIComponent);
function start(code){code.wbDone=true;const D=parse(code.textContent),base=location.origin+(site.customurl?'/':'/'+(site.slug||'')+'/'),el=document.createElement('div');el.className='wb-plan';(code.closest('pre')||code).replaceWith(el);
  mount(el,D,{picture:'https://'+site.host+'/access/'+site.uid+'/'+enc(D.map),href:p=>base+plus(p),open:(p,e)=>{if(window.publish&&window.publish.navigate)window.publish.navigate(p,'',e);else location.href=base+plus(p)}})}
const look=()=>document.querySelectorAll('code.language-wb-map').forEach(c=>{if(!c.wbDone)try{start(c)}catch(e){console.error('Map',e)}});
new MutationObserver(look).observe(document.body||document.documentElement,{childList:true,subtree:true});look();
})();
