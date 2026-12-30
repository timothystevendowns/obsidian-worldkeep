/* On the site: a map or the calendars wherever a page has a block for one, and each place's own map on its page. What is drawn is kept once, in a file of its own, and fetched from there. */
(function(){'use strict';
const site=window.siteInfo,T=window.WorldkeepMaps;if(!site||!T)return;
const enc=p=>p.split('/').map(encodeURIComponent).join('/'),plus=p=>encodeURI(p).replace(/%20/g,'+').replace(/[?#&]/g,encodeURIComponent),at=p=>'https://'+site.host+'/access/'+site.uid+'/'+enc(p),base=location.origin+(site.customurl?'/':'/'+(site.slug||'')+'/');
const bytes=s=>Uint8Array.from(atob(s.replace(/\s+/g,'')),c=>c.charCodeAt(0)),open=(p,e)=>{if(window.publish&&window.publish.navigate)window.publish.navigate(p,'',e);else location.href=base+plus(p)};
const had=new Map;
const get=(file,kind)=>{let p=had.get(file);if(!p){p=(async()=>{const r=await fetch(at(file));if(!r.ok)throw new Error(file+' '+r.status);const t=await r.text(),drawn=/\.svg$/.test(file),m=t.match(drawn?/<metadata[^>]*>([^<]*)</:kind==='globe'?/class="wb-globe-data"[^>]*>([^<]*)</:/class="wb-timeline-data"[^>]*>([^<]*)</);if(!m)throw new Error(file+' has nothing to draw');
  const b=bytes(m[1]);return drawn||kind==='timeline'?new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():new TextDecoder().decode(b)})();had.set(file,p);p.catch(()=>had.delete(file))}return p};
async function put(el,file,kind){try{if(!file)throw new Error('No such map');const D=JSON.parse(await get(file,kind));el.textContent='';
  if(kind==='globe')window.WorldkeepGlobe(el,D,{picture:i=>at(D.pictures[i]),href:p=>base+plus(p),open});else window.WorldkeepTimeline(el,D,{href:p=>base+plus(p),open})}
  catch(e){console.warn('Worldkeep',e);el.textContent=kind==='globe'?'This map isn’t on the website yet.':'The calendar isn’t on the website yet.'}}
if('adoptedStyleSheets' in document){const s=new CSSStyleSheet();s.replaceSync('.wb-placed{margin:1em 0}');document.adoptedStyleSheets=[...document.adoptedStyleSheets,s]}
const box=kind=>{const el=document.createElement('div');el.className='wb-'+kind+' wb-placed';return el};
const said=t=>(t.split('\n').map(l=>l.trim()).find(Boolean)||'').replace(/^!?\[\[|\]\]$/g,'').split('|')[0].replace(/\.md$/,'').trim().normalize('NFC').toLowerCase();
const name=f=>f.replace(/^.*\//,'').replace(/\.md$/,'');
function look(){
  for(const[tag,kind]of[['world-map','globe'],['world-calendar','timeline']])document.querySelectorAll('code.language-'+tag).forEach(c=>{if(c.wbDone)return;c.wbDone=true;const el=box(kind),key=said(c.textContent);(c.closest('pre')||c).replaceWith(el);put(el,kind==='globe'?T.maps[key]:T.line,kind)});
  // A place's own map goes under the title of its page. That part of a page stays while the rest comes and goes with scrolling.
  const f=(window.publish&&window.publish.currentFilepath||'').normalize('NFC'),heads=[...document.querySelectorAll('.markdown-preview-sizer>.mod-header')];
  for(const h of heads){const now=h.querySelector(':scope>.wb-own'),title=h.querySelector('.page-header'),mine=f&&(heads.length<2||title&&title.textContent.trim().normalize('NFC')===name(f));
    if(!mine||now&&now.dataset.page===f)continue;if(now)now.remove();const file=T.pages[f];if(!file)continue;const el=box('globe');el.classList.add('wb-own');el.dataset.page=f;h.append(el);put(el,file,'globe')}}
new MutationObserver(look).observe(document.body||document.documentElement,{childList:true,subtree:true});look();
})();
