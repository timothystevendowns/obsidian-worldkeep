/* Gives Worldkeep's timeline, globe, graphs and maps the look of the site they are on: the colours and fonts that its publish.css, or its theme, really gives to text, headings, links and the page. */
(function(){'use strict';
if(!window.siteInfo)return;
// The names in the charts link to pages of this site, wherever it is.
const site=window.siteInfo,base=location.origin+(site.customurl?'/':'/'+(site.slug||'')+'/'),lead=e=>{const a=e.target.closest&&e.target.closest('.wb-chart a[data-href]');if(a)a.href=base+encodeURI(a.dataset.href).replace(/%20/g,'+').replace(/[?#&]/g,encodeURIComponent)};
for(const k of['pointerover','focusin','click'])document.addEventListener(k,lead,true);
// The page's own list of styles. A very old browser hasn't got one, and then the site's colours are used as they are.
const sheet='adoptedStyleSheets' in document?new CSSStyleSheet():null;if(sheet)document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];let was='',timer=0;
const pen=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
const rgba=c=>{pen.clearRect(0,0,1,1);pen.fillStyle='#000';pen.fillStyle=c;pen.fillRect(0,0,1,1);const d=pen.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};
const mix=(a,b,k)=>[0,1,2].map(i=>Math.round(a[i]*k+b[i]*(1-k))),css=c=>`rgb(${c[0]}, ${c[1]}, ${c[2]})`,light=c=>(c[0]*299+c[1]*587+c[2]*114)/255000;
function read(){
  const on=document.querySelector('.markdown-rendered .wb-timeline,.markdown-rendered .wb-globe,.markdown-rendered .wb-chart,.markdown-rendered .wb-plan'),page=on&&on.closest('.markdown-rendered')||document.querySelector('.markdown-rendered')||document.querySelector('.publish-renderer')||document.body;if(!page)return;
  const box=document.createElement('div');box.hidden=true;box.innerHTML='<p>a</p><h2>a</h2><p><a class="internal-link" href="#">a</a></p>';page.append(box);
  const s=getComputedStyle(box.querySelector('p')),h=getComputedStyle(box.querySelector('h2')),a=getComputedStyle(box.querySelector('a')),text=rgba(s.color),accent=rgba(a.color),font=s.fontFamily,title=h.fontFamily;box.remove();
  let back=null;for(let e=page;e&&!back;e=e.parentElement){const c=rgba(getComputedStyle(e).backgroundColor);if(c[3]>.5)back=c}back=back||(light(text)>.5?[30,30,30]:[255,255,255]);
  const part=k=>css(mix(text,back,k)),v={'--text-normal':css(text),'--text-muted':part(.72),'--text-faint':part(.45),'--text-accent':css(accent),'--interactive-accent':css(accent),'--interactive-accent-hover':css(mix(accent,text,.85)),'--text-on-accent':light(accent)>.55?'#1b1b1b':'#ffffff',
    '--background-primary':css(back),'--background-primary-alt':part(.04),'--background-secondary':part(.05),'--interactive-normal':part(.07),'--background-modifier-hover':part(.1),'--background-modifier-form-field':part(.05),'--background-modifier-border':part(.15),'--background-modifier-border-hover':part(.24),
    '--font-interface':font,'--wb-font':font,'--wb-title':title,'color-scheme':light(back)<.5?'dark':'light'};
  const now='.wb-timeline,.wb-globe,.wb-chart,.wb-plan{'+Object.entries(v).map(([k,x])=>`${k}:${x}`).join(';')+'}';if(!sheet||now===was)return;was=now;sheet.replaceSync(now);
  faces=[[font,400],[font,600],[title,600]];letters()}
const dress=()=>document.querySelectorAll('.wb-timeline,.wb-globe,.wb-plan').forEach(e=>{const p=e.timeline||e.globe||e.plan;if(p&&p.dress)p.dress()});
// Letters from the web come late, and only once something needs them. A drawing can't ask for them itself, so ask here and draw again when any come.
let faces=[];const letters=()=>Promise.all(faces.map(([f,w])=>document.fonts.load(`${w} 14px ${f}`))).then(dress,dress);
document.fonts.addEventListener('loadingdone',()=>{letters()});
const soon=()=>{window.clearTimeout(timer);timer=window.setTimeout(read,60)};
// The site's own styles may come after this, the reader can switch between light and dark, and pages change without a reload.
new MutationObserver(soon).observe(document.documentElement,{attributes:true,attributeFilter:['class','style']});
const start=()=>{read();new MutationObserver(soon).observe(document.body,{attributes:true,attributeFilter:['class','style']});let seen=null;new MutationObserver(()=>{const e=document.querySelector('.wb-timeline,.wb-globe,.wb-chart,.wb-plan');if(e!==seen){seen=e;soon()}}).observe(document.body,{childList:true,subtree:true})};
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);window.addEventListener('load',soon);document.addEventListener('load',e=>{if(e.target.tagName==='LINK')soon()},true);document.fonts.ready.then(soon);
})();
