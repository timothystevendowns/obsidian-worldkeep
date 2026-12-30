/* Worldkeep's timeline: all of history on one line, to scale. Runs in the app, and on the published site from publish.js. */
(function(){'use strict';
// The play control. From here to its end it is word for word the same in globe.js and timeline.js, so that the world and the calendars have the same one.
const PLAYER={css:`
.story{position:relative;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;width:100%;max-width:440px;padding:10px 14px;background:var(--wb-over);backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);-webkit-backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);border:1px solid var(--wb-b);border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.18);font:14px/1.4 var(--wb-font);color:var(--wb-t)}
.story .when{display:flex;flex-direction:column;align-items:center;gap:6px}.story .keys,.story .date{display:flex;align-items:center;justify-content:center;gap:10px;max-width:100%}
.story button{flex:none;box-sizing:border-box;display:grid;place-items:center;width:38px;min-width:0;height:38px;margin:0;padding:0;border:1px solid var(--wb-b);border-radius:50%;background:var(--wb-but);color:var(--wb-t);cursor:pointer}.story button:hover{background:var(--wb-hov)}.story #play{width:50px;height:50px;border-color:var(--wb-a);background:var(--wb-a);color:var(--wb-on)}.story #play:hover{filter:brightness(1.1)}
.story svg{display:block;width:14px;height:14px;margin:0}.story #play svg{width:20px;height:20px}
.focus{position:relative;flex:none;box-sizing:border-box;display:grid;place-items:center;width:38px;height:38px;border:1px solid var(--wb-b);border-radius:50%;background:var(--wb-but);color:var(--wb-t);cursor:pointer}.focus:hover{background:var(--wb-hov)}.story .focus svg{width:19px;height:19px}.focus input{position:absolute;inset:0;margin:0;opacity:0;cursor:pointer}.focus:has(:checked){border-color:var(--wb-a);color:var(--wb-link);box-shadow:inset 0 0 0 1px var(--wb-a)}.focus:has(:focus-visible){outline:2px solid var(--wb-a);outline-offset:2px}
.story .date a{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 18px/1.25 var(--wb-title);color:var(--wb-link);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer}.story .date a:hover{text-decoration-thickness:2px}.story .date a:focus-visible{outline:2px solid var(--wb-a);outline-offset:2px;border-radius:3px}
.story .dial{position:static;display:block;width:100%;height:38px;cursor:ew-resize;touch-action:none}.story .dial.on{cursor:grabbing}
.story .far{width:100%;height:14px;margin:0;padding:0;border:0;-webkit-appearance:none;appearance:none;background:linear-gradient(var(--wb-b),var(--wb-b)) center/100% 3px no-repeat;cursor:pointer}.story .far::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:14px;border-radius:5px;background:linear-gradient(90deg,var(--wb-on) 1px,transparent 1px 4px,var(--wb-on) 4px 5px,transparent 5px 8px,var(--wb-on) 8px) center/9px 6px no-repeat var(--wb-a);border:0}.story .far::-moz-range-thumb{width:26px;height:14px;border-radius:5px;background:linear-gradient(90deg,var(--wb-on) 1px,transparent 1px 4px,var(--wb-on) 4px 5px,transparent 5px 8px,var(--wb-on) 8px) center/9px 6px no-repeat var(--wb-a);border:0}`,
html:`<div class="when"><div class="keys"><button id="back" title="Previous event" aria-label="Previous event"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1h2v10H1zM11 1v10L4 6z" fill="currentColor"/></svg></button><button id="play" aria-label="Play"></button><button id="on" title="Next event" aria-label="Next event"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M9 1h2v10H9zM1 1v10l7-5z" fill="currentColor"/></svg></button><label class="focus" title="Auto focus: move to what happens"><input id="focus" type="checkbox" checked aria-label="Auto focus"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></label><label class="focus" title="Auto speed: play faster through the times when nothing happens"><input id="hurry" type="checkbox" checked aria-label="Auto speed"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7.500 3v3.500c0 2.500 4.500 3.500 4.500 5.500s-4.500 3-4.500 5.500V21M16.500 3v3.500c0 2.500-4.500 3.500-4.500 5.500s4.500 3 4.500 5.500V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></label></div><div class="date"><a href="#"></a></div></div><canvas class="dial" title="Drag to turn through history"></canvas><input class="far" type="range" min="0" step="1" aria-label="Event">`,
play:v=>'<svg viewBox="0 0 12 12" aria-hidden="true"><path d="'+(v?'M2 1h3v10H2zM7 1h3v10H7z':'M2.500 1 11 6 2.500 11z')+'" fill="currentColor"/></svg>',
// The dial: a gray line with a dot for every day something happened, which counts what fell on it, over the names of the months. What lasted for years goes above it.
// T is the day under the needle, v how far it has just turned, E what happened, in order, each with its day d, and at() works out a date. Where days pass faster than they can be told apart, their marks are drawn out into streaks.
draw(dial,C,{T,v,PX,E,at,S=[],rows=0,shade,going}){const g=dial.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1),w=dial.clientWidth,h=dial.clientHeight,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));if(!w)return;if(dial.width!=Math.round(w*dpr)||dial.height!=Math.round(h*dpr)){dial.width=Math.round(w*dpr);dial.height=Math.round(h*dpr)}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const X=d=>w/2+(d-T)*PX,dim=x=>Math.max(0,1-Math.pow(Math.abs(clamp(x,0,w)-w/2)/(w/2),4)),V=Math.min(v,w),far=(w/2+V)/PX,thin=Math.max(.12,1/(1+V/6)),y=(S.length?rows*5+2:0)+11;
 const fade=C.f.replace(/^rgba?\(([^)]*)\)$/,(_,n)=>`rgba(${n.split(',').slice(0,3)},0)`),line=g.createLinearGradient(0,0,w,0);line.addColorStop(0,fade);line.addColorStop(.12,C.f);line.addColorStop(.88,C.f);line.addColorStop(1,fade);g.fillStyle=line;g.fillRect(0,y-1,w,2);
 g.textBaseline='middle';g.textAlign='left';g.font=`600 12px ${C.head}`;for(let d=Math.max(0,Math.floor(T-far-120/PX));d<=T+far;d++){const n0=at(d),n=n0.d-1,m=n0.c.m[n0.m][1],first=n==0,x=X(d);g.globalAlpha=dim(x)*thin;g.fillStyle=first?C.m:C.f;g.fillRect(x-.5-V/2,y+1,1+V,first?22:n%5==0&&n<m-2?7:4);if(!first||V>40)continue;g.globalAlpha=dim(x+40)*(1-V/40);g.fillStyle=C.t;g.fillText(n0.c.m[n0.m][0]+' '+n0.y,x+6,y+18)}
 for(const s of S){const a=Math.max(0,X(s.a)),b=Math.min(w,s.b==null?w:X(s.b));if(b<=a)continue;const f=g.createLinearGradient(0,0,w,0),c=shade(s);f.addColorStop(0,c+'00');f.addColorStop(.12,c);f.addColorStop(.88,c);f.addColorStop(1,c+'00');g.globalAlpha=going(s)?.95:.4;g.fillStyle=f;g.fillRect(a,s.l*5,b-a,3)}
 // The needle, behind the dots, so that a day it stands on keeps its number.
 g.globalAlpha=1;g.fillStyle=C.t;g.fillRect(w/2-.75,y-10,1.5,h-y+10);
 let i=0;for(let a=0,b=E.length;a<b;i=a){const m=a+b>>1;if(E[m].d<Math.floor(T-far)-2)a=m+1;else b=m}
 const dots=[];for(;i<E.length&&X(E[i].d)<=w+V+9;i++){const b=Math.floor(E[i].d+1e-6),o=dots[dots.length-1];if(o&&o.b==b){o.n++;o.z=E[i].d}else dots.push({b,a:E[i].d,z:E[i].d,n:1,c:E[i].c})}
 for(const o of dots.sort((a,b)=>a.n-b.n)){const x=X((o.a+o.z)/2),r=o.n>1?7:4,on=T>=o.b&&T<o.b+1;if(x<-V-9||x>w+V+9)continue;g.globalAlpha=dim(x)*Math.max(.3,thin);g.lineCap='round';g.lineWidth=2*r;g.strokeStyle=o.n<2&&o.c||C.a;g.beginPath();g.moveTo(x-V/2,y);g.lineTo(x+V/2+.01,y);g.stroke();
  if(on&&V<2){g.lineWidth=1.5;g.strokeStyle=C.t;g.beginPath();g.arc(x,y,r+2.25,0,7);g.stroke()}if(o.n>1&&V<4){g.fillStyle=C.on;g.textAlign='center';g.font=`600 11px ${C.font}`;g.fillText(o.n,x,y+.5)}}g.globalAlpha=1}};
// The end of the play control.
const CSS=PLAYER.css+`.ink{display:none;font-family:var(--wb-font)}.ink.head{font-family:var(--wb-title)}*{box-sizing:border-box}
:host{all:initial;--wb-font:var(--font-interface,-apple-system,system-ui,sans-serif);--wb-title:var(--wb-font);--wb-a:var(--interactive-accent,#71bf98);--wb-on:var(--text-on-accent,#14201a);--wb-link:var(--text-accent,#71bf98);--wb-p:var(--background-primary,#1e1e1e);--wb-over:color-mix(in srgb,var(--wb-p) 90%,transparent);--wb-s:var(--background-secondary,#262626);--wb-b:var(--background-modifier-border-hover,#444);--wb-l:var(--background-modifier-border,#3a3a3a);--wb-hov:var(--background-modifier-hover,#333);--wb-but:var(--interactive-normal,#262626);--wb-t:var(--text-normal,#ddd);--wb-m:var(--text-muted,#a3a3a3);--wb-f:var(--text-faint,#6a6a6a);display:block;box-sizing:border-box;position:relative;height:min(780px,88vh);min-height:540px;margin:0 0 1.6em;background:var(--wb-p);color:var(--wb-t);font:15px/1.45 var(--wb-font)}
:host(.app){height:100vh;min-height:0;margin:0;background:none}:host(.app:fullscreen),:host(.app.full){background:var(--wb-p)}:host(:fullscreen){height:100vh;margin:0}
:host(.full){position:fixed;inset:0;z-index:9999;height:100vh;height:100dvh;margin:0}
#app{display:flex;flex-direction:column;height:100%}
:host(.app) #app,:host(.full) #app,:host(:fullscreen) #app{padding:12px 16px 10px}
#main .story{margin-bottom:10px}
button,input{font:inherit;color:inherit}
button{border:1px solid var(--wb-b);border-radius:7px;background:color-mix(in srgb,var(--wb-but) 78%,transparent);padding:4px 11px;cursor:pointer;color:var(--wb-t)}
button:hover{background:var(--wb-hov)}
#top{position:relative;z-index:5;display:flex;align-items:flex-start;gap:16px}#main{flex:1;min-width:0}
#side{position:absolute;right:-44px;top:0;z-index:6;display:flex;flex-direction:column;align-items:flex-end;gap:8px}:host #app{position:relative;padding-right:44px}:host(.app) #app,:host(.full) #app,:host(:fullscreen) #app{padding-right:60px}.sq{box-sizing:border-box;display:flex;align-items:center;gap:9px;width:32px;height:32px;padding:0 7px;overflow:hidden;white-space:nowrap;font-size:13px;transition:width .18s ease}.sq:not(.on,[aria-expanded=true]):hover,.sq:focus-visible,.sq:has(:focus-visible){width:184px;z-index:3}.sq svg{flex:none;width:16px;height:16px;margin:0;display:block}@media(prefers-reduced-motion:reduce){.sq{transition:none}}
.lune{display:flex;align-items:center;gap:6px;margin:0 0 8px;color:var(--wb-m);font-size:12px}.lune svg{width:12px;height:12px}
#side .sq{border-radius:8px;background:var(--wb-over);backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);-webkit-backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);border-color:var(--wb-l)}#side .sq:hover{border-color:var(--wb-a)}#filter[aria-expanded=true]{border-color:var(--wb-a)}#filter.on{border-color:var(--wb-a);color:var(--wb-link);box-shadow:0 0 0 1px var(--wb-a),0 0 9px var(--wb-a)}
#picked{display:none;flex-direction:column;gap:6px}#picked button{height:32px;background:var(--wb-over);backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);-webkit-backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);font-size:13px}#clear{border-radius:8px}
#how{display:none}#how button{flex:1;border-radius:0;color:var(--wb-m)}#how button:first-child{border-radius:7px 0 0 7px;border-right:0}#how button:last-child{border-radius:0 7px 7px 0}#how button[aria-pressed=true]{background:var(--wb-a);color:var(--wb-on)}
.search{position:relative;width:32px;height:32px;transition:width .18s ease}.search{z-index:4}.search:hover{width:150px}.search:focus-within{width:min(300px,calc(100vw - 180px))}@media(prefers-reduced-motion:reduce){.search{transition:none}}.search svg{z-index:1;position:absolute;left:8px;top:8px;width:16px;height:16px;pointer-events:none}
.search input,.cast input{box-sizing:border-box;width:100%;height:32px;padding:0 10px;border:1px solid var(--wb-b);border-radius:8px;background:var(--wb-over);backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);-webkit-backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);outline:none!important}.search input{padding-left:32px}.search:hover input{background:var(--wb-hov)}.search input:focus,.cast input:focus{border-color:var(--wb-a)}.search input::placeholder,.cast input::placeholder{color:var(--wb-m)}.search:not(:focus-within,:hover) input{padding:0;color:transparent;cursor:pointer}.search:not(:focus-within,:hover) input::placeholder{color:transparent}
#kinds{position:absolute;right:0;top:0;display:none;flex-direction:column;gap:6px;width:226px}#kinds.on{display:flex}#kinds>button{display:flex;align-items:center;gap:8px;height:32px;padding:0 10px;background:var(--wb-over);backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);-webkit-backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);border-radius:8px;font-size:13px}#kinds>button:hover{border-color:var(--wb-a)}#kinds>button span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}#kinds>button::after{content:'▾';color:var(--wb-m)}#kinds>button.on{background:var(--wb-a);border-color:var(--wb-a);color:var(--wb-on)}#kinds>button.on::after{color:var(--wb-on)}
.cast{position:absolute;right:0;display:none;width:min(380px,100%)}.cast.on{display:block}.cast input{background:var(--wb-over)}
.list{display:none;margin-top:4px;max-height:min(340px,var(--room,340px));overflow:auto;padding:4px 0;background:var(--wb-over);backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);-webkit-backdrop-filter:blur(12px) contrast(.45) brightness(1.55) saturate(1.8);border:1px solid var(--wb-b);border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:13px}.list.on{display:block}.search .list{position:absolute;right:0;top:100%;width:max(100%,min(380px,calc(100vw - 40px)));box-sizing:border-box}
.sign{display:inline-block;box-sizing:border-box;flex:none;width:10px;height:10px;margin-right:8px;border:1px solid var(--wb-b);border-radius:50%}.sign.gem{width:8px;height:8px;margin:0 9px 1px 1px;border-radius:1px;transform:rotate(45deg)}
.opt{display:flex;align-items:baseline;gap:10px;padding:5px 14px;cursor:pointer}.opt b{font-weight:500;color:var(--wb-t);text-decoration:underline;text-decoration-color:var(--wb-a);text-underline-offset:3px}
.opt>span{flex:0 1 auto;min-width:0}.opt[aria-selected=true]>span::before{content:'✓ '}.opt[aria-selected=true]{background:var(--wb-hov)}.opt.on{background:var(--wb-l)}.opt small{color:var(--wb-m);flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.opt em{font-style:normal;color:var(--wb-m);font-variant-numeric:tabular-nums;white-space:nowrap}
.none{padding:10px 14px;color:var(--wb-m)}
:focus-visible{outline:2px solid var(--wb-a);outline-offset:1px}
/* What is in view is only said to those who can't see it. */
#where{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
#view{position:relative;flex:1;min-height:0;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab}
#view:focus-visible{outline-offset:-2px}:host(.app) #view:focus-visible{outline:none}:host(.app) #view,:host(.full) #view,:host(:fullscreen) #view{touch-action:none}
#view.drag{cursor:grabbing}#view.over{cursor:pointer}
canvas{position:absolute;inset:0;width:100%;height:100%}
#card{position:absolute;display:none;padding:12px 15px 6px;overflow:auto;background:var(--wb-over);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--wb-b);border-radius:8px;cursor:default;user-select:text;-webkit-user-select:text}
#card h2{margin:0 26px 5px 0;font-weight:600;font-size:16px;line-height:1.3;font-family:var(--wb-title);color:var(--wb-t)}#card p{margin:0 0 8px}#card h3{margin:0 0 6px;font:600 15px/1.35 inherit;font-weight:600;color:var(--wb-link)}#card a{color:var(--wb-link);text-decoration:none}#card a:hover{text-decoration:underline}
#card button{position:absolute;right:6px;top:6px;border:0;background:none;padding:0 7px;font-size:18px}
footer{padding-top:7px;color:var(--wb-m);font-size:13px}
@media(max-width:640px){#top{align-items:stretch}}
#card h2 a{color:inherit}
/* The buttons and the time control are always white, whatever the theme, and what is behind shows through a little, blurred. */
.story,#side,#kinds,.cast{color-scheme:light;--wb-p:#fff;--wb-over:rgba(255,255,255,.75);--wb-s:#f4f4f5;--wb-but:rgba(255,255,255,.65);--wb-hov:#f0f0f1;--wb-b:#c9c9cd;--wb-l:#dcdce0;--wb-t:#222;--wb-m:#66666b;--wb-f:#a6a6ab;--wb-link:var(--wb-a);color:#222}
/* What is typed in looks like any other field, as the theme has it. */
.cast input,.search:focus-within input{background:linear-gradient(var(--background-modifier-form-field,transparent),var(--background-modifier-form-field,transparent)),var(--background-primary,#fff);backdrop-filter:none;-webkit-backdrop-filter:none;color:var(--text-normal,#222);border-color:var(--background-modifier-border,#dcdce0)}.cast input::placeholder,.search:focus-within input::placeholder{color:var(--text-faint,#8a8a90)}.cast input:focus,.search:focus-within input{border-color:var(--wb-a)}.search:focus-within>svg{color:var(--text-muted,#66666b)}
.gone{padding:20px;color:var(--wb-m)}`;
const HTML=`<div id="app"><div id="top"><div id="main"><div class="story">${PLAYER.html}</div><div id="where" aria-live="polite"></div>
</div>
<div id="side"><button id="full" class="sq"></button><button id="filter" class="sq" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 5h17l-6.500 8v6.500l-4-2V13z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Filter</span></button><div class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.500a6.500 6.500 0 1 0 13 0 6.500 6.500 0 1 0-13 0zM15.500 15.500 21 21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><input id="find" type="text" autocomplete="off" spellcheck="false" aria-label="Find a name or any words" placeholder="Find a day"><div id="found" class="list"></div></div></div><div id="kinds" role="group" aria-label="Filters"><div id="picked"><div id="how" role="group" aria-label="How filters combine"><button data-all="1">All of these</button><button data-all="">Any of these</button></div><button id="clear">Clear filters</button></div></div></div>
<div id="view" tabindex="0" aria-label="Timeline of the world's history, to scale"><canvas></canvas><div id="card"></div></div>
<footer></footer></div>`;
/* The colours are the ones of the vault's or the site's own theme, or else Worldkeep's. A drawing needs them worked out. */
// Turns written HTML into elements, without anything in it that could run. In a drawing, it is read as part of a drawing.
const parsed=(html,svg)=>{const b=new DOMParser().parseFromString(svg?'<body><svg>'+html+'</svg>':'<body>'+html,'text/html').body;b.querySelectorAll('script,iframe,object,embed,base,meta,link,form,animate,set').forEach(e=>e.remove());
 b.querySelectorAll('*').forEach(e=>{for(const a of [...e.attributes])if(/^on/i.test(a.name)||/^(href|src|xlink:href|action|formaction)$/i.test(a.name)&&/^(javascript|vbscript|data:text)/i.test(a.value.replace(/[^!-~]/g,'')))e.removeAttribute(a.name)});return[...(svg?b.firstChild:b).childNodes]};
const pour=(el,html)=>{el.replaceChildren(...parsed(html,el.namespaceURI==='http://www.w3.org/2000/svg'));return el};
const inks=(root,o)=>{const s=document.createElement('i');s.className='ink';root.append(s);const c=getComputedStyle(s);for(const k of ['a','on','link','p','s','b','l','t','m','f']){s.style.color=`var(--wb-${k})`;o[k]=c.color}o.font=c.fontFamily;s.className='ink head';o.head=c.fontFamily;s.remove();return o};
// Draws into an element. env: href(note), open(note, event), app, start (a day's number, to open it).
function mount(host,D,env){const root=host.shadowRoot||host.attachShadow({mode:'open'});pour(root,'<style>'+CSS+'</style>'+HTML);host.classList.toggle('app',!!env.app);const $=i=>root.getElementById(i);
// The calendars, each from the day it takes over. An older page has none in it, and means the two of Nimria.
const CAL=(D.calendars||[{w:'Cycle',t:'month, day n',n:'Pre-Serahic',f:0,o:0,m:['Spring','Summer','Turnfall','Winter'].map(n=>[n,90])},{w:'Year',t:'day month',n:'Serahic',f:2163962,o:2163870,m:'Janumind Feruamind Marchuamind Aipplemind Meimind Jumind Julaanmind Gustmind Septermind Octermind Nonvermind Dennermind'.split(' ').map(n=>[n,30])}]).map(c=>{let k=0;const b=c.m.map(m=>{const a=k;k+=m[1];return a});return{...c,len:k,b}});
const LATE=CAL[CAL.length-1],YR=LATE.len,MO=YR/LATE.m.length,END=D.end;
const ERA=D.eras;
const SPAN=D.spans||[],HUE=['#f2b84b','#7fb2ff','#e07fc0','#6fd3a5','#ff8f6b','#b79bff','#c9d65a','#5fd0d8'],rows=SPAN.reduce((a,s)=>Math.max(a,s.l+1),0),until=s=>s.b==null?END:s.b;
const view=$('view'),cv=view.querySelector('canvas'),g=cv.getContext('2d'),card=$('card'),find=$('find'),where=$('where');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches,C=inks(root,{}),K=inks(root.querySelector('.story'),{});
function date(s){s=Math.max(0,Math.min(END-1,Math.floor(s)));let i=CAL.length-1;while(i&&s<CAL[i].f)i--;const c=CAL[i],t=s-c.o,y=Math.floor(t/c.len),r=t-y*c.len;let m=c.m.length-1;while(m&&c.b[m]>r)m--;return{c,y:y+1,m,d:r-c.b[m]+1}}
const own=c=>c.w!=='Year',year=d=>own(d.c)?d.c.w+' '+d.y:''+d.y,mon=d=>d.c.m[d.m][0],some=(c,m,n,many)=>c.t==='day month'?`${n} ${m}`:c.t==='month day'?`${m} ${n}`:`${m}, day${many?'s':''} ${n}`,dayName=d=>some(d.c,mon(d),d.d),ended=(c,y)=>own(c)?`, ${c.w.toLowerCase()} ${y}`:(c.t==='day month'?' ':', ')+y,full=d=>dayName(d)+ended(d.c,d.y);
const num=n=>Math.round(n).toLocaleString('en-US'),plural=(n,w)=>num(n)+' '+w+(Math.round(n)===1?'':'s');
D.days.forEach(d=>{d.at=date(d.s);d.hit=false;d.v=d.v||[];d.all=parsed(d.html).filter(p=>p.nodeType===1).map(p=>p.textContent).join(' ');d.text=d.v.length?d.v.join(' · '):d.all});
// Every day is on the line, with what its Events section says, or else its own words. A filter leaves the days it doesn't find as small gray dots.
const tally=l=>l.every(d=>d.v.length)?plural(l.reduce((n,d)=>n+d.v.length,0),'event'):plural(l.length,'day');
const told=D.days;told.forEach(d=>d.on=true);const byDay=new Map(D.days.map(d=>[d.s,d]));
// The day the play control stands at, as a place on the line: the middle of that day. A thin line marks it here too.
let cur=(told.length?told[told.length-1].s:END-1)+.5;const focus=$('focus'),dial=root.querySelector('.dial'),far=root.querySelector('.far'),dated=root.querySelector('.date a'),PX=8;focus.parentNode.title='Auto focus: move the line along with the day';
let W=1,H=1,R={},t0=0,ppd=1,fit=1,spots=[],hover=null,flight=0,query=false,sel=null,shown=told,playing=null,rush=0;
const deepest=()=>64;
function clamp(){ppd=Math.max(fit,Math.min(deepest(),ppd));const span=W/ppd,p=Math.min(span*.25,4*YR);t0=span>=END?(END-span)/2:Math.max(-p,Math.min(END+p-span,t0))}
function size(){const keep=t0+W/2/ppd,was=ppd<=fit*1.001;W=view.clientWidth;H=view.clientHeight;const r=devicePixelRatio||1;cv.width=W*r;cv.height=H*r;g.setTransform(r,0,0,r,0,0);
  R.row=H>560?17:5;R.rows=rows?rows*R.row+8:0;R.map=H-30;R.fan=R.map-22;R.name=R.fan-24;R.span=R.name-R.rows-6;R.band=R.span-54;
  fit=W/(END*1.015);if(was)ppd=fit;t0=keep-W/2/ppd;clamp();draw()}
const X=s=>(s-t0)*ppd;
// Pieces of time of one size that are in view: a function that gives where each starts and what it is called.
function pieces(kind,step,fn){const a=Math.max(0,t0),b=Math.min(END,t0+W/ppd);
  const run=(from,to,base,len)=>{if(to<=a||from>=b)return;let i=Math.floor((Math.max(a,from)-base)/len);for(;;i++){const s=base+i*len,e=s+len;if(s>=Math.min(b,to))break;const u=Math.max(s,from),v=Math.min(e,to);if(v>u)fn(u,v)}};
  if(kind==='day')return run(0,END,0,1);
  CAL.forEach((c,i)=>{const from=c.f,to=i<CAL.length-1?CAL[i+1].f:END;if(kind==='year')return run(from,to,c.o-c.len,step*c.len);
    if(to<=a||from>=b)return;for(let y=Math.floor((Math.max(a,from)-c.o)/c.len);c.o+y*c.len<Math.min(b,to);y++)c.m.forEach((m,k)=>{const s=c.o+y*c.len+c.b[k],u=Math.max(s,from),v=Math.min(s+m[1],to);if(v>u&&v>a&&u<b)fn(u,v)})})}
const clip=(t,w)=>{if(g.measureText(t).width<=w)return t;let a=0,b=t.length;while(a<b){const m=(a+b+1)>>1;g.measureText(t.slice(0,m)+'…').width<=w?a=m:b=m-1}return a?t.slice(0,a).trimEnd()+'…':''};
function words(t,w,n){const out=[];let l='';const all=t.split(/\s+/);for(let i=0;i<all.length;i++){const k=l?l+' '+all[i]:all[i];if(g.measureText(k).width<=w)l=k;else{if(out.length===n-1){out.push(clip(l+' '+all.slice(i).join(' ').slice(0,80),w));return out}if(l)out.push(l);l=all[i]}}if(l)out.push(l);return out}
// A name that stays in sight for as long as any of its stretch of time does.
function sticky(t,a,b,y,pad=6){const l=Math.max(a,0)+pad,r=Math.min(b,W)-pad,w=g.measureText(t).width;if(r-l<w)return false;g.fillText(t,l,y);return true}
function name(a,b){const p=a.at,q=b.at;if(a===b)return full(p);if(p.c===q.c&&p.y===q.y){if(p.m===q.m)return some(p.c,mon(p),p.d+'–'+q.d,true)+ended(p.c,p.y);return `${mon(p)}–${mon(q)}, ${year(p).toLowerCase()}`}
  return p.c!==q.c?`${p.c.w} ${p.y} to ${q.c.w.toLowerCase()} ${q.y}`:own(p.c)?`${p.c.w}s ${p.y}–${q.y}`:`${p.y}–${q.y}`}
function group(){const out=[];let c=null;for(const d of shown){const x=X(d.s+.5);if(c&&x-c.x0<30){c.list.push(d);c.x1=x}else{c={x0:x,x1:x,list:[d]};out.push(c)}}
  const measure=c=>{c.x=(c.x0+c.x1)/2;c.n=c.list.length;c.r=c.n>1?Math.min(20,8+Math.sqrt(c.n)*1.4):5;return c},done=[];
  for(let c of out){measure(c);while(done.length&&c.x-done[done.length-1].x<c.r+done[done.length-1].r+3){const p=done.pop();c=measure({x0:p.x0,x1:c.x1,list:p.list.concat(c.list)})}done.push(c)}
  return done}
function draw(){if(!W)return;if(!C.f){inks(root,C);inks(root.querySelector('.story'),K);if(!C.f)return}g.clearRect(0,0,W,H);const span=W/ppd,xa=X(0),xb=X(END);
  // The line itself, with a dot for every day something happened.
  const by=R.band;g.fillStyle=C.f;g.fillRect(xa,by-1,xb-xa,2);
  {g.fillStyle=C.f;for(const d of D.days){if(d.on)continue;const x=X(d.s+.5);if(x>-3&&x<W+3){g.beginPath();g.arc(x,by,2.5,0,7);g.fill()}}}
  // Dates under the line.
  g.textBaseline='middle';const y1=by+22,y2=by+40;
  const tick=(x,h)=>{g.fillStyle=C.f;g.fillRect(Math.round(x),by+1,1,h)};
  if(ppd>=19){g.font=`13px ${C.font}`;g.textAlign='center';g.globalAlpha=Math.max(0,1-rush/40);if(rush<40)pieces('day',1,a=>{const d=date(a);g.fillStyle=byDay.has(a)&&byDay.get(a).on?C.link:C.m;g.fillText(d.d,X(a+.5),y1)});g.globalAlpha=1;g.textAlign='left';
    g.font=`600 14px ${C.head}`;pieces('month',1,(a,b)=>{const d=date(a);tick(X(a),46);g.fillStyle=C.t;sticky(`${mon(d)}, ${year(d).toLowerCase()}`,X(a),X(b),y2)||sticky(mon(d),X(a),X(b),y2)})}
  else if(MO*ppd>=34){g.textAlign='left';g.font=`13px ${C.font}`;pieces('month',1,(a,b)=>{const d=date(a),n=mon(d);tick(X(a),20);g.fillStyle=C.m;sticky(n,X(a),X(b),y1)||sticky(n.slice(0,4),X(a),X(b),y1,3)});
    g.font=`600 14px ${C.head}`;pieces('year',1,(a,b)=>{tick(X(a),46);g.fillStyle=C.t;sticky(year(date(a)),X(a),X(b),y2)})}
  else{g.font=`600 13px ${C.head}`;const step=[1,2,5,10,20,50,100,200,500,1000].find(n=>n*YR*ppd>=62)||1000;let last=-99;
    const meets=CAL.slice(1).map(c=>c.f);g.textAlign='center';
    const mark=(s,t)=>{const x=X(s);if(x<-40||x>W+40)return;tick(x,7);const w=g.measureText(t).width/2+7;if(x-w<last||x<w-6||x>W-w+6)return;if(!meets.includes(s)&&meets.some(m=>Math.abs(x-X(m))<w+18))return;g.fillStyle=C.m;g.fillText(t,x,y1+3);last=x+w};
    const a=t0,b=t0+span,A=[];CAL.forEach((c,i)=>{const to=i<CAL.length-1?CAL[i+1].f:END+1;if(i||step>1)A.push([c.f,''+date(c.f).y]);for(let n=Math.max(step,Math.floor(((a-c.o)/c.len+1)/step)*step);c.o+(n-1)*c.len<Math.min(b+1,to);n+=step){const s=c.o+(n-1)*c.len;if(i||step>1?s>c.f:s>=c.f)A.push([s,''+n])}});
    A.forEach(v=>mark(...v));g.textAlign='left';g.font=`13px ${C.font}`;g.fillStyle=C.m;if(CAL.length>1)CAL.forEach((c,i)=>{const x=X(c.f),n=`${c.w}s of the ${c.n} calendar`,z=i<CAL.length-1?X(CAL[i+1].f):X(END);sticky(n,x,z,y2+4)||sticky(c.n,x,z,y2+4);if(i&&x>0&&x<W){g.fillStyle=C.m;g.fillRect(x,by+1,1,46)}})}
  // What lasted for years, such as a dynasty: a band from its first day to its last, with its name where there is room.
  for(const s of SPAN){const a=Math.max(-9,X(s.a)),b=Math.min(W+9,X(until(s))),y=R.span+s.l*R.row,h=R.row-3;if(b<=0||a>=W)continue;const c=s.h||HUE[s.c%8];g.fillStyle=c+(R.row>9?'59':'cc');g.fillRect(a,y,Math.max(2,b-a),h);g.fillStyle=c;g.fillRect(a,y,2,h);if(R.row>9){g.font=`600 12px ${C.font}`;g.textAlign='left';g.fillStyle=C.t;if(!sticky(s.n,a,b,y+h/2+.5,7)){const l=Math.max(a,0)+7,t=clip(s.n,Math.min(b,W)-l-4);if(t.length>5)g.fillText(t,l,y+h/2+.5)}}}
  // The eras, under a line with a mark where each begins.
  for(const e of ERA){const a=Math.max(0,X(e.a)),b=Math.min(W,X(e.b)),w=b-a;if(w<=0)continue;
    g.fillStyle=C.l;g.fillRect(a,R.name,w,1);if(X(e.a)>0)g.fillRect(a,R.name,1,22);g.font=`600 14px ${C.head}`;g.fillStyle=C.t;g.textAlign='left';const t=sticky(e.name,a,b,R.name+13,6);if(!t){g.font=`600 11px ${C.head}`;sticky(e.name,a,b,R.name+13,4)}}
  // What happened: circles that split apart as you zoom in, with names where there is room.
  spots=[];{const cs=group(),lanes=Math.max(1,Math.floor((R.band-22)/50)),put=[];place(cs);if(sel)for(let L=0;L<lanes;L++)put.push({lane:L,l:sel.l-6,w:sel.w+12,x:-1e9,card:true});
    const order=[...cs].filter(c=>c.x>-30&&c.x<W+30).sort((a,b)=>b.x-a.x);
    for(const c of order){const one=c.n===1;g.font=`600 14px ${C.head}`;c.title=one&&ppd>3?dayName(c.list[0].at):name(c.list[0],c.list[c.n-1]);let w=g.measureText(c.title).width;g.font=`14px ${C.font}`;
      c.sub=one?words(c.list[0].text,Math.max(w,165),2):[query?`${c.n} matching days`:tally(c.list)];c.sub.forEach(t=>w=Math.max(w,g.measureText(t).width));c.w=w+14;const flip=c.x+c.w>W;c.l=flip?c.x-c.w:c.x;c.flip=flip;c.lane=-1}
    // Right to left, so each name can sit above the ones after it; names that point left come last, the other way round.
    const fits=(c,L)=>put.every(p=>p===c||!(p.lane===L&&c.l<p.l+p.w+6&&p.l<c.l+c.w+6)&&!(p.lane>L&&p.x>c.l-3&&p.x<c.l+c.w+3)&&!(p.lane<L&&c.x>p.l-3&&c.x<p.l+p.w+3)),lane=c=>{for(let L=0;L<lanes;L++)if(fits(c,L)){c.lane=L;put.push(c);return true}return false};
    for(const c of [...order.filter(c=>!c.flip),...order.filter(c=>c.flip).reverse()]){
      if(c.x<0||c.x>W||c.l<0||sel&&c.list[0]===sel.d||lane(c)||!c.flip)continue;
      // The last ones have no room on their right. If a name just before one is in its way, that one goes to the left of its own dot, if it can.
      for(const p of put.filter(p=>!p.flip&&p.x<c.x&&p.l+p.w+3>c.l)){const l=p.l;p.l=p.x-p.w;p.flip=true;if(p.l>=0&&fits(p,p.lane)&&lane(c))break;p.l=l;p.flip=false}}
    const cy=R.band,label=(c,L,hot)=>{const y=cy-22-(L+1)*50+4;g.fillStyle=hot?C.a:C.f;g.fillRect(c.x-.5,y,1,cy-y);if(hot){g.fillStyle=C.s;g.fillRect(c.l,y-2,c.w+4,18+c.sub.length*16+4)}
      const x=c.flip?c.l:c.l+8;g.textAlign='left';g.font=`600 14px ${C.head}`;g.fillStyle=C.t;g.fillText(c.title,x,y+8);g.font=`14px ${C.font}`;g.fillStyle=C.m;c.sub.forEach((t,i)=>g.fillText(t,x,y+25+i*15))};
    put.forEach(c=>{if(!c.card&&c!==hover)label(c,c.lane)});
    for(const c of cs){if(c.x<-30||c.x>W+30)continue;{const own=c.n===1&&c.list[0].c||[C.a],one=2*Math.PI/own.length;own.forEach((h,i)=>{g.fillStyle=h;g.beginPath();if(own.length>1)g.moveTo(c.x,cy);g.arc(c.x,cy,c.r,i*one-Math.PI/2,(i+1)*one-Math.PI/2);g.fill()})}if(sel&&c.list[0]===sel.d&&c.n===1){g.strokeStyle=C.t;g.lineWidth=2;g.beginPath();g.arc(c.x,cy,c.r+4,0,7);g.stroke()}if(c.n>1){g.fillStyle=C.on;g.textAlign='center';g.font=`600 13px ${C.font}`;g.fillText(c.n,c.x,cy+1)}spots.push(c)}
    const h=hover&&spots.find(c=>c.list[0]===hover.list[0]);if(h&&!(sel&&h.list[0]===sel.d))label(h,Math.max(0,h.lane),true)}
  if(playing&&playing.on)cur=playing.at;turnDial();{const x=X(cur);if(x>-2&&x<W+2){g.globalAlpha=playing?1:.55;g.fillStyle=C.t;g.fillRect(x-.75,R.band-11,1.5,60);g.globalAlpha=1}}
  // All of history along the bottom, with the part in view marked.
  const mx=s=>s/END*W,ma=mx(Math.max(0,t0)),mb=mx(Math.min(END,t0+span)),mw=Math.max(3,mb-ma),ml=Math.min(W-3,ma-(mw-(mb-ma))/2);
  if(ppd>fit*1.02){g.fillStyle=C.a;g.globalAlpha=.12;g.beginPath();g.moveTo(0,R.fan);g.lineTo(W,R.fan);g.lineTo(ml+mw,R.map);g.lineTo(ml,R.map);g.fill();g.globalAlpha=1}
  ERA.forEach((e,k)=>{g.fillStyle=k%2?C.b:C.l;g.fillRect(mx(e.a),R.map,mx(e.b)-mx(e.a),22)});
  for(const h of [false,true])D.days.forEach(d=>{if(!!d.on===h){g.fillStyle=h?C.a:C.f;g.fillRect(mx(d.s),R.map+(h?3:7),h&&query?2:1,h?16:8)}});
  g.strokeStyle=C.t;g.lineWidth=1.5;g.strokeRect(ml+.5,R.map-.5,mw-1,23);
  const n=shown.filter(d=>d.s>=t0-.5&&d.s<t0+span-.5),a=date(t0+.01),b=date(t0+span-.01),dd=Math.min(span,END),big=dd>=2*YR?plural(dd/YR,'year'):dd>=2*MO?plural(dd/MO,'month'):plural(dd,'day');
  pour(where,`<span><b>${playing&&playing.on?full(date(playing.at)):span>90*YR?(a.c===b.c?`${a.c.w}s ${a.y} to ${b.y}`:`${a.c.w} ${a.y} to ${b.c.w.toLowerCase()} ${b.y}`):full(a)+' to '+full(b)}</b></span><span>${big} in view, ${query?`${n.length} of ${shown.length} matching ${shown.length===1?'day':'days'}`:tally(n)}</span>`)}
// The card for the day being read sits above its dot and moves with it.
function place(cs){if(sel){const c=cs.find(c=>c.list.includes(sel.d));if(!flight&&(c.n>1||c.x<-10||c.x>W+10))sel=null;else{sel.w=Math.min(400,W-12);sel.x=X(sel.d.s+.5);sel.l=Math.max(6,Math.min(W-sel.w-6,sel.x-sel.w/2))}}
  card.style.display=sel?'block':'none';if(!sel)return;if(card.day!==sel.d){card.day=sel.d;pour(card,`<button aria-label="Close">×</button><h2></h2>${sel.d.html}`);const day=document.createElement('a');day.dataset.p=sel.d.p[0];day.textContent=full(sel.d.at);card.querySelector('h2').append(day);card.querySelector('h2').after(...sel.d.v.map(t=>{const h=document.createElement('h3');h.textContent=t;return h}));{const up=(D.moons||[]).filter(m=>(m.s==null||sel.d.s>=m.s)&&(m.e==null||sel.d.s<=m.e));card.querySelector('h2').after(...up.map(m=>lune(sel.d.s,m,D.moons.length>1)))}card.querySelectorAll('a[data-p]').forEach(a=>a.href=env.href(a.dataset.p));card.scrollTop=0;card.firstChild.onclick=()=>{sel=null;draw()};}
  card.style.width=sel.w+'px';card.style.left=sel.l+'px';card.style.bottom=(H-R.band+16)+'px';card.style.maxHeight=(R.band-20)+'px'}
let queued=0;const later=()=>{if(!queued)queued=window.requestAnimationFrame(()=>{queued=0;clamp();draw()})};
// Flies the way a map does: pulls back, crosses the gap, and comes down again, so distance in time can be felt.
function fly(mid,span,own){if(!own)halt(true);window.cancelAnimationFrame(flight);span=Math.max(W/deepest(),Math.min(W/fit,span));const u0=t0+W/2/ppd,w0=W/ppd,dx=mid-u0,r=1.35,as=b=>-Math.sign(b)*Math.asinh(Math.abs(b));let S,at;hover=null;
  if(Math.abs(dx)<w0*1e-4){S=Math.log(span/w0)/r;at=t=>[u0+t*dx,w0*Math.exp(r*t*S)]}
  else{const d=Math.abs(dx),b0=(span*span-w0*w0+r**4*d*d)/(2*w0*r*r*d),b1=(span*span-w0*w0-r**4*d*d)/(2*span*r*r*d),r0=as(b0),r1=as(b1);S=(r1-r0)/r;at=t=>[u0+dx*w0/(r*r*d)*(Math.cosh(r0)*Math.tanh(r*t*S+r0)-Math.sinh(r0)),w0*Math.cosh(r0)/Math.cosh(r*t*S+r0)]}
  const T=calm?0:Math.min(2600,300+Math.abs(S)*170),t1=performance.now(),go=n=>{const p=T?Math.min(1,Math.max(0,n-t1)/T):1,e=p<.5?2*p*p:1-2*(1-p)*(1-p),[u,w]=p===1?[mid,span]:at(e);if(p===1)flight=0;ppd=W/w;t0=u-w/2;clamp();draw();if(p<1)flight=window.requestAnimationFrame(go)};T?flight=window.requestAnimationFrame(go):go(t1)}
// Goes in just far enough for the day's dot to stand on its own, so a lonely day keeps its lonely surroundings.
const read=d=>{cur=d.s+.5;const i=shown.indexOf(d),near=Math.min(i?d.s-shown[i-1].s:1e9,i<shown.length-1?shown[i+1].s-d.s:1e9),need=Math.min(deepest(),62/near),k=ppd>=need&&ppd<need*8?ppd:need;sel={d};fly(d.s+.5,W/k)}
function into(c){if(c.n===1)return read(c.list[0]);const a=c.list[0].s,b=c.list[c.n-1].s;fly((a+b+1)/2,Math.max((b-a+1)*1.25,5))}
const mid=()=>t0+W/2/ppd;
// When it plays, it goes on playing from the day it comes to, and only the last few days on the way there are seen going by. Some way past a day, back is that day again first.
// A moon on a day, as the globe shows it (globe.js): its month has `d` days, and it is `o` days ahead. The lit side is on the right while it grows, and on the left as it wanes.
const phase=(T,P,o)=>{const d=((Math.floor(T+1e-6+o)%P)+P)%P+1,a=Math.round(P/4+.5),b=Math.ceil(P/2),c=Math.round(P*3/4);return{n:d==1||d==P?'New moon':d<a?'Waxing crescent':d==a?'First quarter':d<b?'Waxing gibbous':d==b?'Full moon':d<c?'Waning gibbous':d==c?'Last quarter':'Waning crescent',f:(d-.5)/P}};
function lune(T,m,named){const p=phase(T,m.d,m.o),i=document.createElement('div'),x=5*Math.cos(2*Math.PI*p.f),r=p.f<.5;i.className='lune';pour(i,`<svg viewBox="-6 -6 12 12" aria-hidden="true"><circle r="5" fill="#3a3f4a"/><path d="M0 -5A5 5 0 0 ${r?1:0} 0 5A${Math.abs(x).toFixed(2)} 5 0 0 ${(x>0)==r?0:1} 0 -5Z" fill="#ece6f2"/><circle r="5" fill="none" stroke="#8a8f9c" stroke-width=".6"/></svg>`);i.append(named?m.n+': '+p.n.toLowerCase().replace(' moon',''):p.n);return i}
// The dial goes from day to day as the globe's does, and catches on an event it is let go beside. While Auto focus is on, the line comes along.
let marks=[],seen0=null,drawn0='',drag=null,sliding=0;const nears=()=>{let b=null;for(const d of shown)if(!b||Math.abs(d.s+.5-cur)<Math.abs(b.s+.5-cur))b=d;return b},opened=()=>!!sel&&card.style.display!=='none';
const remark=()=>{marks=shown.flatMap(d=>{const n=Math.max(1,d.v.length),c=[].concat(d.c||[]);return Array.from({length:n},(_,i)=>({d:d.s,c:c[i]||c[0]}))});far.max=Math.max(0,shown.length-1);far.disabled=!shown.length;drawn0=''};
function turnDial(){const T=cur-.5,v=seen0==null?0:Math.abs(T-seen0)*PX,k=[T.toFixed(3),dial.clientWidth,v>.5,C.a,C.t].join();seen0=T;const i=shown.findLastIndex(d=>d.s<=T+1e-6);if(!sliding)far.value=Math.max(0,i);dated.textContent=full(date(cur));if(k===drawn0)return;drawn0=k;PLAYER.draw(dial,K,{T,v,PX,E:marks,at:date});if(v>.5)window.requestAnimationFrame(turnDial)}
const come=()=>{if(focus.checked)t0=cur-W/2/ppd;later()},stand=d=>{halt(true);window.cancelAnimationFrame(flight);flight=0;cur=d.s+.5;sel={d};come()},first=()=>(shown.length?shown[0].s:0)+.5,end=()=>(shown.length?shown[shown.length-1].s:END-1)+.5,turn=n=>{cur=Math.max(first(),Math.min(end(),cur+n))};
const settle=()=>{const d=nears();if(d&&Math.abs(d.s+.5-cur)*PX<=6)stand(d);else come()};
dial.onpointerdown=e=>{if(e.button)return;dial.setPointerCapture(e.pointerId);halt(true);window.cancelAnimationFrame(flight);flight=0;sel=null;drag={x:e.clientX,far:0};dial.classList.add('on')};
dial.onpointermove=e=>{if(!drag)return;const x=e.clientX-drag.x;drag.far+=Math.abs(x);drag.x=e.clientX;turn(-x/PX);come()};
dial.onpointerup=dial.onpointercancel=e=>{if(!drag)return;const tap=drag.far<4&&e.type==='pointerup';drag=null;dial.classList.remove('on');if(tap){const b=dial.getBoundingClientRect();turn((e.clientX-b.left-b.width/2)/PX)}settle()};
let rest=0;root.querySelector('.story').addEventListener('wheel',e=>{e.preventDefault();halt(true);window.cancelAnimationFrame(flight);flight=0;sel=null;turn((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*(e.deltaMode?16:1)/PX);come();window.clearTimeout(rest);rest=window.setTimeout(settle,160)},{passive:false});
far.oninput=()=>{const d=shown[+far.value];if(d){sliding=1;stand(d)}};far.onchange=()=>sliding=0;
// In the app the date opens its day here, and closes it again. On the site it leads to the day's note.
dated.onclick=e=>{e.preventDefault();const d=byDay.get(Math.floor(cur));if(!env.app&&d&&d.p&&d.p[0]){env.open(d.p[0],e);return}if(opened()){sel=null;draw();return}const n=nears();if(n)read(n)};
function hop(n){if(playing){const p=playing,past=p.day-shown[p.i].s-.5;p.i=Math.max(0,Math.min(shown.length-1,n>0?p.i+1:past>3?p.i:p.i-1));p.day=shown[p.i].s+.5;p.at=p.day-Math.max(-12,Math.min(12,p.day-p.at));p.t=hurry.checked||calm||p.i>=shown.length-1?0:null;sel={d:shown[p.i]};return}const l=shown;if(!l.length)return;const e=.6,at=cur;const d=n>0?l.find(d=>d.s+.5>at+e)||l[0]:[...l].reverse().find(d=>d.s+.5<at-e)||l[l.length-1];read(d)}
// Play goes through the days that are shown, with the one it has come to open above the line. It keeps the pace of the globe's scrubber (globe.js): a day takes a second, but with Auto speed there is time to read each one, and then a quiet time gathers speed little by little, races, and slows down again for the next.
// The view follows a moment behind, so a change of pace is never a jolt.
// The longer a quiet time, the longer it takes to pass, but by ever less for each day. When there are so many that they alone would last over two minutes, they are all cut by the same share.
const PLAY=32,hurry=$('hurry'),ease=x=>x*x*x*(x*(6*x-15)+10),quiet=n=>Math.min(n,14,Math.pow(n,.26));
function halt(moving){if(!playing)return;window.cancelAnimationFrame(playing.id);cur=playing.at;playing=null;rush=0;where.setAttribute('aria-live','polite');face();if(!moving)draw()}
function face(){const b=$('play');pour(b,PLAYER.play(playing));b.title=playing?'Pause':'Play';b.setAttribute('aria-label',b.title)}
// How long the days from one shown day to the next take: a while to read it, at a day a second, and then the rest.
function lap(i,cut){const d=shown[i],r=Math.max(2.5,Math.min(6.5,1.6+(d.v.length?d.v.join(' ').length+d.all.length:d.all.length)*.014)),n=shown[i+1].s-d.s,h=Math.min(n,r),q=n-h,t=q?Math.max(.4*Math.min(1,q),quiet(n)*cut):0;return{r,n,h,q,t,k:Math.max(1,r/(h+t))}}
const reach=(l,s)=>{s/=l.k;return s<l.h?s:l.q?(x=>{const v=Math.min(1,l.q/l.t);return l.h+v*l.t*x+(l.q-v*l.t)*ease(x)})(Math.min(1,(s-l.h)/l.t)):l.n};
function play(){if(!shown.length)return;let i=shown.findLastIndex(d=>d.s+.5<=cur+1e-6);const m=cur;let wrap=false;if(i<0||i>=shown.length-1){i=0;wrap=true}
  let day=shown[i].s+.5;if(!wrap&&m>day+.6)day=m;else sel={d:shown[i]};
  let all=0;for(let k=0;k<shown.length-1;k++)all+=quiet(shown[k+1].s-shown[k].s);const p=playing={i,day,at:day,on:false,cut:Math.max(.15,Math.min(1,120/(all||1))),t:null,id:0};where.setAttribute('aria-live','off');face();
  if(focus.checked)fly(day,W/Math.max(PLAY,ppd),true);else later();let last=0;const go=n=>{if(playing!==p)return;if(!host.isConnected)return halt();p.id=window.requestAnimationFrame(go);const dt=Math.min(.05,(n-(last||n))/1000);last=n;if(flight)return;p.on=true;const was=p.at;
    if(p.i>=shown.length-1){p.at+=(p.day-p.at)*(1-Math.exp(-dt/.2));if(focus.checked)t0=p.at-W/2/ppd;draw();p.t=(p.t||0)+dt;if(p.t>2.5)halt();return}
    const a=shown[p.i].s+.5;let l=lap(p.i,p.cut);
    if(hurry.checked||calm){if(p.t==null){let u=0,v=(l.h+l.t)*l.k;for(let k=0;k<40;k++){const c=(u+v)/2;if(reach(l,c)<p.day-a)u=c;else v=c}p.t=p.day>a?u:0}
      p.t+=dt;p.day=calm?a:a+reach(l,p.t);if(p.t>=(l.h+l.t)*l.k)p.day=a+l.n}else{p.t=null;p.day+=dt}
    if(p.day>=a+l.n-1e-9){p.i++;p.day=Math.max(p.day,shown[p.i].s+.5);p.t=hurry.checked||calm||p.i>=shown.length-1?0:null;if(p.i>=shown.length-1||hurry.checked)p.day=shown[p.i].s+.5;sel={d:shown[p.i]}}
    p.at+=(p.day-p.at)*(calm?1:1-Math.exp(-dt/.2));rush=focus.checked?(p.at-was)*ppd:0;if(focus.checked)t0=p.at-W/2/ppd;draw()};p.id=window.requestAnimationFrame(go)}
$('play').onclick=()=>playing?halt():play();face();
function zoom(k,x=W/2){if(playing&&focus.checked)x=W/2;window.cancelAnimationFrame(flight);flight=0;const s=t0+x/ppd;ppd*=k;ppd=Math.max(fit,Math.min(deepest(),ppd));t0=s-x/ppd;later()}
const local=e=>{const b=view.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]},spot=(x,y)=>{let best=null,bd=1e9;for(const c of spots){const d=Math.hypot(x-c.x,y-R.band);if(d<c.r+7&&d<bd){best=c;bd=d}}if(best)return best;const cy=R.band;return spots.find(c=>c.lane>=0&&x>=c.l&&x<=c.l+c.w&&y>=cy-22-(c.lane+1)*50&&y<cy-22-c.lane*50-2)};
// On a page, scrolling still scrolls the page until the timeline has been clicked.
let awake=false;const wide=()=>env.app||host.classList.contains('full')||document.fullscreenElement===host;host.addEventListener('pointerleave',()=>awake=false);
view.addEventListener('wheel',e=>{if(!awake&&!wide()&&!e.ctrlKey&&Math.abs(e.deltaY)>=Math.abs(e.deltaX))return;const over=e.target.closest('#card');if(over&&over.scrollHeight>over.clientHeight+2&&!e.ctrlKey&&Math.abs(e.deltaY)>=Math.abs(e.deltaX))return;e.preventDefault();const m=e.deltaMode?20:1,[x]=local(e);if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&!e.ctrlKey){halt();window.cancelAnimationFrame(flight);t0+=e.deltaX*m/ppd;later()}else zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaY*m))*(e.ctrlKey?.012:.0042)),x)},{passive:false});
const ptr=new Map();let from=null,moved=false,onMap=false,gap=0;
const jump=x=>{t0=Math.max(0,Math.min(1,x/W))*END-W/2/ppd;later()};
view.addEventListener('pointerdown',e=>{awake=true;if(!ptr.size)moved=false;if(e.button||e.target.closest('#card'))return;halt();const[x,y]=local(e);ptr.set(e.pointerId,[x,y]);moved=false;window.cancelAnimationFrame(flight);flight=0;if(ptr.size===1){from=[x,t0];onMap=y>=R.map-4&&ppd>fit*1.02;if(onMap)jump(x)}else{const p=[...ptr.values()];gap=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])}});
view.addEventListener('pointermove',e=>{const[x,y]=local(e);if(!ptr.has(e.pointerId)){if(e.target===cv||e.target===view){const c=spot(x,y);view.classList.toggle('over',!!c||!!band(x,y));if((c&&c.list[0])!==(hover&&hover.list[0])){hover=c;draw()}}return}
  ptr.set(e.pointerId,[x,y]);if(ptr.size===2){const p=[...ptr.values()],n=Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);if(gap)zoom(n/gap,(p[0][0]+p[1][0])/2);gap=n;moved=true;from=null;return}
  if(!from)return;if(!moved){if(Math.abs(x-from[0])<5)return;try{view.setPointerCapture(e.pointerId)}catch{}}moved=true;view.classList.add('drag');if(onMap)jump(x);else{t0=from[1]-(x-from[0])/ppd;later()}});
const up=e=>{if(!ptr.delete(e.pointerId))return;view.classList.remove('drag');if(e.type==='pointerup'&&!moved&&!onMap&&!e.target.closest('a')){const[x,y]=local(e),c=spot(x,y);if(c)into(c);else if(sel){sel=null;draw()}else if(band(x,y)){const s=band(x,y),l=until(s)-s.a;tapped(s.p);fly(s.a+l/2,l*1.15)}else if(Math.abs(y-R.band)<14)zoomTo(x);else if(y>=R.name&&y<R.fan){const k=ERA.find(k=>x>=X(k.a)&&x<X(k.b));if(k){tapped(k.p);fly((k.a+k.b)/2,(k.b-k.a)*1.04)}}}if(!ptr.size)from=null};
const band=(x,y)=>SPAN.find(s=>{const t=R.span+s.l*R.row;return y>=t&&y<t+R.row&&x>=X(s.a)-3&&x<=Math.max(X(until(s)),X(s.a)+2)+3});
const zoomTo=x=>fly(t0+x/ppd,W/ppd/8);
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);view.addEventListener('pointerleave',e=>{if(!view.hasPointerCapture(e.pointerId)){ptr.delete(e.pointerId);if(!ptr.size)from=null}if(hover){hover=null;draw()}});
view.addEventListener('click',e=>{if(moved&&e.target.closest('a'))e.preventDefault()},true);view.addEventListener('dragstart',e=>e.preventDefault());

$('back').onclick=()=>hop(-1);$('on').onclick=()=>hop(1);
// Filters. Each chosen one is a number (a note the days link to) or text to look for in the days themselves.
const plain=t=>t.normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase(),picked=$('picked'),filter=$('filter'),panel=$('kinds'),tail=p=>(p||'').split('/').pop();
// An era or a long event stands for every day in it, and not only for those that name it.
for(const [p,a,b] of [...ERA.map(e=>[e.p,e.a,e.b-1]),...SPAN.map(s=>[s.p,s.a,until(s)])]){const n=tail(p);if(!n)continue;let i=D.ents.findIndex(e=>e.k==='Events'&&e.n===n);if(i<0)i=D.ents.push({n,k:'Events',w:''})-1;D.days.forEach(d=>{if(d.s>=a&&d.s<=b&&!d.e.includes(i))d.e=[...d.e,i]})}
// A faction stands for every day that anyone or anything of it is on.
for(const [n,l] of Object.entries(D.belongs||{})){let i=D.ents.findIndex(e=>e.k==='Factions'&&e.n===n);if(i<0)i=D.ents.push({n,k:'Factions',w:''})-1;D.days.forEach(d=>{if(!d.e.includes(i)&&l.some(x=>d.e.includes(x)))d.e=[...d.e,i]})}
D.ents.forEach(e=>e.p=plain(e.n));D.days.forEach(d=>{d.set=new Set(d.e);d.q=plain([d.all,...d.v,d.m||'',...d.own.map(i=>D.ents[i].n)].join(' '))});
// What happened on a single day has no note of its own, so it is chosen by its words.
const LINES=new Map;D.days.forEach(d=>d.v.forEach(t=>{const l=LINES.get(t);l?l.days.push(d):LINES.set(t,{t,p:plain(t),days:[d]})}));
const GROUPS=[['Characters','Items'],['Places'],['Events'],['Campaigns'],['Factions'],['Lore','Tags']].map(g=>g.filter(k=>k==='Events'||D.ents.some(e=>e.k===k))).filter(g=>g.length&&(g[0]!=='Events'||LINES.size||D.ents.some(e=>e.k==='Events')));
let picks=[],every=true;
const has=i=>picks.includes(i),fits=(d,p)=>typeof p==='number'?d.set.has(p):d.q.includes(plain(p)),called=p=>typeof p==='number'?D.ents[p].n:LINES.has(p)?p:`“${p}”`;
function apply(go){halt();query=picks.length>0;D.days.forEach(d=>d.hit=query&&(every?picks.every(p=>fits(d,p)):picks.some(p=>fits(d,p))));shown=query?D.days.filter(d=>d.hit):told;D.days.forEach(d=>d.on=query&&d.hit);if(!query)told.forEach(d=>d.on=true);if(sel&&!shown.includes(sel.d))sel=null;hover=null;remark();
  
  picked.style.display=query?'flex':'none';$('how').style.display=picks.length>1?'flex':'none';folds.forEach(r=>r.say());filter.classList.toggle('on',query);{const t=query?`Filter: ${picks.length} in use`:'Filter';filter.setAttribute('aria-label',t);filter.querySelector('span').textContent=t}
  root.querySelectorAll('#how button').forEach(b=>b.setAttribute('aria-pressed',!!b.dataset.all===every));
  if(go&&query&&shown.length){cur=Math.max(first(),Math.min(end(),cur));const a=shown[0].s,b=shown[shown.length-1].s;fly((a+b+1)/2,Math.max((b-a+1)*1.18,40))}else draw()}
function add(p,stay){if(!has(p))picks.push(p);apply(!stay)}
function remove(p){picks=picks.filter(q=>q!==p);apply(picks.length>0)}
// What can be picked now, best match first: of some kinds, or of all. With "all of these", only names that still leave something to see.
const WHAT={Characters:'Character',Items:'Item',Lore:'Lore',Events:'Event',Factions:'Faction',Tags:'Tag'};
function offer(text,g){const q=plain(text),pool=every&&picks.length?shown:D.days,live=new Set(pool),count=new Map();pool.forEach(d=>d.e.forEach(i=>count.set(i,(count.get(i)||0)+1)));
  const rank=p=>!q||p.startsWith(q)?0:p.split(/[^a-z0-9]+/).some(w=>w.startsWith(q))||p.includes(' '+q)?1:p.includes(q)?2:9;
  const l=[...count].map(([i,n])=>{const e=D.ents[i];return{k:i,n:e.n,p:e.p,c:n,t:plural(n,'day'),r:rank(e.p),kind:e.k,s:e.k==='Places'?'in '+(e.w&&e.w!=='Locations'?e.w:'the world'):g?.length===1?'':e.k==='Campaigns'?e.w||(/^One/.test(e.n)?'One shot':'Campaign'):WHAT[e.k]}}).filter(o=>o.r<9&&(g?g.includes(o.kind):q&&!has(o.k)));
  g&&g[0]==='Campaigns'&&!q?l.sort((a,b)=>a.n.localeCompare(b.n,'en',{numeric:true})):l.sort((a,b)=>a.r-b.r||b.c-a.c||a.p.localeCompare(b.p));
  if(g?g[0]==='Events':q)l.push(...[...LINES.values()].map(x=>({k:x.t,n:x.t,p:x.p,r:rank(x.p),s:'',days:x.days.filter(d=>live.has(d))})).filter(o=>o.r<9&&o.days.length&&(g||!has(o.k))).map(o=>({...o,t:o.days.length>1?plural(o.days.length,'day'):full(o.days[0].at)})));
  if(!g){const n=pool.filter(d=>q&&fits(d,text)).length;if(q.length>1&&n&&!has(text))l.push({k:text,n:`Days that mention “${text}”`,p:'',t:plural(n,'day'),s:''})}
  return l}
// A box to type in, with a list under it to choose from.
const lister=(inp,list,get,pick,shut)=>{let hits=[],at=-1;const all=()=>[...list.querySelectorAll('.opt')],q=()=>inp.value.trim();
  const mark=(j,show)=>{at=j;all().forEach((r,i)=>{r.classList.toggle('on',i===j);if(i===j&&show)r.scrollIntoView({block:'nearest'})})},go=h=>{if(h)pick(h.k)};
  const fill=()=>{hits=get(q());list.replaceChildren(...hits.map((o,j)=>{const r=document.createElement('div'),s=document.createElement('span'),m=document.createElement('small'),c=document.createElement('em'),t=plain(q());r.className='opt';r.setAttribute('role','option');r.setAttribute('aria-selected',has(o.k));
      const k=t?o.p.indexOf(t):-1;if(k>=0&&o.p.length===o.n.length){const b=document.createElement('b');b.textContent=o.n.slice(k,k+t.length);s.append(o.n.slice(0,k),b,o.n.slice(k+t.length))}else s.textContent=o.n;const e=typeof o.k==='number'?D.ents[o.k]:0;if(e&&(e.k==='Characters'||e.k==='Items')){const d=document.createElement('i');d.className='sign'+(e.k==='Items'?' gem':'');if(e.h)d.style.background=`linear-gradient(135deg,${e.h} 15%,${e.j||e.h} 85%)`;s.prepend(d)}m.textContent=o.s||'';c.textContent=o.t;r.append(s,m,c);r.onclick=()=>go(o);r.onpointermove=()=>{if(at!==j)mark(j)};return r}));
    if(!hits.length){const d=document.createElement('div');d.className='none';d.textContent='Nothing on the timeline matches that.';list.append(d)}list.scrollTop=0;mark(q()&&hits.length?0:-1)};
  inp.setAttribute('aria-label',inp.placeholder);inp.oninput=fill;list.addEventListener('mousedown',e=>e.preventDefault());
  inp.onkeydown=e=>{e.stopPropagation();const n=hits.length;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(n)mark(((at<0&&e.key==='ArrowUp'?0:at)+(e.key==='ArrowDown'?1:-1)+n)%n,true)}else if(e.key==='Enter'){e.preventDefault();go(hits[at])}else if(e.key==='Escape'){e.preventDefault();shut()}};
  return{fill,again(){const y=list.scrollTop;inp.value='';fill();list.scrollTop=y}}};
// One row for each kind of thing. Its list stays open, so several can be chosen one after another.
const unlist=()=>folds.forEach(r=>r.close()),unfold=on=>{panel.classList.toggle('on',on);filter.setAttribute('aria-expanded',on);if(!on)unlist()};
const folds=GROUPS.map(g=>{const b=document.createElement('button'),lab=document.createElement('span'),pop=document.createElement('div'),title=g[0]==='Lore'&&g[1]?'Lore and tags':g.length>1?'Characters and items':g[0];b.append(lab);b.setAttribute('aria-haspopup','listbox');b.dataset.kind=title;pop.className='cast';pour(pop,'<input type="text" autocomplete="off" spellcheck="false"><div class="list on" role="listbox"></div>');panel.insertBefore(b,picked);panel.after(pop);const [inp,list]=pop.children;inp.placeholder='Find '+(title==='Characters and items'?'a character or item':{Characters:'a character',Items:'an item',Places:'a place',Events:'an event',Campaigns:'a campaign',Factions:'a faction',Tags:'a tag'}[g[0]]||'lore'+(g[1]?' or a tag':''));
  const close=()=>{pop.classList.remove('on');b.setAttribute('aria-expanded','false')},l=lister(inp,list,q=>offer(q,g),k=>{has(k)?remove(k):add(k);l.again()},()=>{close();b.focus()});
  const under=()=>{const y=panel.offsetTop+panel.offsetHeight+6;pop.style.top=y+'px';pop.style.setProperty('--room',Math.max(120,$('app').clientHeight-y-70)+'px')};
  b.onclick=()=>{if(pop.classList.contains('on'))return close();unlist();under();pop.classList.add('on');b.setAttribute('aria-expanded','true');inp.value='';l.fill();inp.focus()};
  return{pop,b,close,say(){const m=picks.filter(p=>typeof p==='number'?g.includes(D.ents[p].k):g[0]==='Events'&&LINES.has(p)).map(called);lab.textContent=b.title=m.length?m.length<3?m.join(', '):m.length+' chosen':title;b.classList.toggle('on',!!m.length);if(pop.classList.contains('on'))under()}}});
filter.onclick=()=>unfold(!panel.classList.contains('on'));
const found=$('found'),hunt=lister(find,found,q=>offer(q),k=>{add(k);find.value='';find.blur()},()=>{find.value='';find.blur()});
const hunting=()=>{found.classList.toggle('on',!!find.value.trim());if(find.value.trim())hunt.fill()};find.oninput=hunting;find.onfocus=()=>{unfold(false);hunting()};find.onblur=()=>found.classList.remove('on');
root.addEventListener('pointerdown',e=>{if(folds.every(r=>!r.pop.contains(e.target)&&!r.b.contains(e.target)))unlist()},true);
root.querySelectorAll('#how button').forEach(b=>b.onclick=()=>{every=!!b.dataset.all;apply(true)});$('clear').onclick=()=>{picks=[];apply()};apply();
root.addEventListener('keydown',e=>{if(e.target===find||e.target.closest('#kinds,.cast')||e.ctrlKey||e.metaKey||e.altKey||e.key===' '&&e.target.closest('button,label'))return;const k={' ':()=>$('play').click(),ArrowRight:()=>hop(1),ArrowLeft:()=>hop(-1),ArrowUp:()=>fly(mid(),W/ppd/4),ArrowDown:()=>fly(mid(),W/ppd*4),'+':()=>fly(mid(),W/ppd/4),'=':()=>fly(mid(),W/ppd/4),'-':()=>fly(mid(),W/ppd*4),Escape:()=>{if(host.classList.contains('full')){host.classList.remove('full');said()}else if(sel){sel=null;draw()}else fly(END/2,W/fit)}}[e.key];if(k){e.preventDefault();k()}});
// A long event or an era goes to its note with two clicks: the first one zooms to it.
let tap={p:'',t:-1e9};const tapped=p=>{if(performance.now()-tap.t>600)tap={p,t:performance.now()}};
view.addEventListener('dblclick',e=>{if(e.target.closest('#card')||!tap.p||performance.now()-tap.t>900)return;const p=tap.p;tap={p:'',t:-1e9};if(document.fullscreenElement)document.exitFullscreen();host.classList.remove('full');env.open(p,e)});
view.addEventListener('click',e=>{const a=e.target.closest('a[data-p]');if(!a||moved||e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();if(document.fullscreenElement)document.exitFullscreen();host.classList.remove('full');env.open(a.dataset.p,e)});
const big=()=>host.classList.contains('full')||document.fullscreenElement===host,arrows=d=>`<svg viewBox="0 0 14 14" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.17" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const fs=$('full'),said=()=>{const w=big();pour(fs,arrows(w?'M12.500 1.500 8.500 5.500M8.500 2v3.500H12M1.500 12.500l4-4M5.500 12V8.500H2':'M8.500 5.500l4-4M9 1.500h3.500V5M5.500 8.500l-4 4M5 12.500H1.500V9')+`<span>${w?'Leave full screen':'Full screen'}</span>`);root.querySelector('footer').textContent=(wide()?'Scroll up and down to zoom.':'Click the timeline, then scroll up and down to zoom.')+' Drag the line, or swipe sideways, to move through time. Click a dot to see what happened.'};
fs.onclick=()=>{if(big()){host.classList.remove('full');if(document.fullscreenElement)document.exitFullscreen()}else{host.classList.add('full');try{const q=host.requestFullscreen();if(q)q.catch(()=>{})}catch{}}said()};host.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement!==host)host.classList.remove('full');said()});said();
new ResizeObserver(()=>{if(view.clientWidth&&view.clientHeight)size()}).observe(view);document.fonts.ready.then(()=>draw());if(env.app&&!env.quiet)view.focus({preventScroll:true});
if(env.start!=null){const d=D.days.find(d=>d.s===env.start);const l=d?0:[...ERA,...SPAN].find(x=>x.a===env.start);if(d)window.setTimeout(()=>read(d),200);else if(l)window.setTimeout(()=>fly((l.a+until(l))/2,(until(l)-l.a)*1.15),200)}
// Where it is and what is chosen, to go back to in one drawn afresh. What is chosen goes by name, as its number may have changed.
for(const t of env.tools||[]){const b=document.createElement('button');b.className='sq tool';pour(b,t.icon+`<span>${t.name}</span>`);b.onclick=()=>{b.blur();t.run()};$('side').append(b)}
const SHARE={who:['Characters','Items'],camps:['Campaigns'],flags:['Factions']},short=e=>e.k==='Campaigns'?e.n.replace(/^Campaign \d+ - /,''):e.n,kinded=l=>picks.filter(p=>typeof p==='number'&&l.includes(D.ents[p].k)).map(p=>short(D.ents[p]));
host.timeline={
  // The day and those chosen, for the world to go on with, and from it. What else is chosen stays.
  get shared(){return{day:Math.floor(cur),who:kinded(SHARE.who),camps:kinded(SHARE.camps),flags:kinded(SHARE.flags)}},
  set shared(s){const was=this.shared,same=['who','camps','flags'].every(k=>[...was[k]].sort().join('|')===[...s[k]].sort().join('|'));if(!same){const kinds=Object.values(SHARE).flat(),l=D.ents.flatMap((e,i)=>Object.keys(SHARE).some(k=>SHARE[k].includes(e.k)&&s[k].includes(short(e)))?[i]:[]);picks=[...picks.filter(p=>typeof p!=='number'||!kinds.includes(D.ents[p].k)),...l];if(l.length>1)every=false;apply()}
    if(Math.floor(cur)!==s.day){halt(true);window.cancelAnimationFrame(flight);flight=0;sel=null;cur=Math.max(0,Math.min(END-1,s.day))+.5;const x=X(cur);if(!(x>20&&x<W-20))t0=cur-W/2/ppd;clamp()}draw()},
  dress(){inks(root,C);inks(root.querySelector('.story'),K);drawn0='';draw()},get state(){return{cur,date:dated.textContent,playing:!!playing,n:shown.length,at:+far.value,focus:focus.checked,t0,ppd,W}},only(k,n,day){const i=D.ents.findIndex(e=>e.k===k&&e.n===n);if(i>=0){picks=[i];apply(true)}const d=day!=null&&D.days.find(d=>d.s===day);if(d)window.setTimeout(()=>read(d),400)},get back(){return{t0,ppd,every,picks:picks.map(p=>typeof p==='number'?[D.ents[p].k,D.ents[p].n,D.ents[p].w]:p),cur,sel:sel&&sel.d.s}},set back(b){window.setTimeout(()=>{every=b.every;picks=b.picks.map(p=>Array.isArray(p)?D.ents.findIndex(e=>e.k===p[0]&&e.n===p[1]&&e.w===p[2]):p).filter(p=>p!==-1);apply();window.cancelAnimationFrame(flight);flight=0;t0=b.t0;ppd=b.ppd;if(b.cur!=null)cur=b.cur;clamp();draw()})}};
}
window.WorldkeepTimeline=mount;
// On the site: unpack the timeline wherever a page has one. Publish swaps pages without reloading, so keep watching.
const site=window.siteInfo;if(!site)return;
const enc=p=>p.split('/').map(encodeURIComponent).join('/'),plus=p=>encodeURI(p).replace(/%20/g,'+').replace(/[?#&]/g,encodeURIComponent);
async function start(el){el.wbDone=true;try{const raw=Uint8Array.from(atob(el.querySelector('.wb-timeline-data').textContent.replace(/\s+/g,'')),c=>c.charCodeAt(0));
  const D=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).json();
  const base=location.origin+(site.customurl?'/':'/'+(site.slug||'')+'/');
  mount(el,D,{href:p=>base+plus(p),open:(p,e)=>{if(window.publish&&window.publish.navigate)window.publish.navigate(p,'',e);else location.href=base+plus(p)}})}catch(e){console.error('Timeline',e)}}
const look=()=>document.querySelectorAll('.wb-timeline').forEach(el=>{if(!el.wbDone&&el.querySelector('.wb-timeline-data'))start(el)});
new MutationObserver(look).observe(document.body||document.documentElement,{childList:true,subtree:true});look();
})();
