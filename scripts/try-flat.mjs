// Makes the world of a copy of a vault flat, looks at everything on it, and makes it a globe again.
// npm run try:flat <copy of a vault> <folder for the pictures>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault, out }) => {
  const E = `[...document.querySelectorAll('.worldkeep-view .worldkeep-live.is-globe')].pop()`, G = `${E}.globe`, S = `${E}.shadowRoot`, PAGE = 'Locations/All Nimria.md';
  const page = () => { const t = readFileSync(join(vault, PAGE), 'utf8'); return { t, still: t.match(/src="(data:[^"]*)"/)[1], d: JSON.parse(Buffer.from(t.match(/wb-globe-data"[^>]*>([^<]*)</)[1].replace(/\s/g, ''), 'base64')) }; };
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`${E}?.globe?.state.shown.length>0`); await wait(3); await shot('before');

  // The card.
  const open = async () => { await js(`app.commands.executeCommandById('worldkeep:world-settings');1`); await until(`!!document.querySelector('.wb-card .wb-map-small')||!!document.querySelector('.wb-card input[type=color]')`); await wait(.6); };
  const put = (label, v, how = 'input') => js(`(()=>{const i=document.querySelector('.wb-card [aria-label=${JSON.stringify(label)}]');i.value=${JSON.stringify(String(v))};i.dispatchEvent(new Event('${how}'));return 1})()`), tick = t => js(`(()=>{const l=[...document.querySelectorAll('.wb-card .wb-tick')].find(l=>l.textContent===${JSON.stringify(t)});l.querySelector('input').click();return 1})()`);
  const press = t => js(`(()=>{const b=[...document.querySelectorAll('.wb-card button')].find(b=>b.textContent===${JSON.stringify(t)});if(!b||b.disabled)return 0;b.click();return 1})()`), card = `document.querySelector('.wb-card')`;
  await open(); await put('Size in kilometres', 20000); await press('Flat'); await wait(1); await shot('card-flat'); await press('Save'); const t0 = Date.now(); await until(`!${card}`); await wait(1);
  await until(`!app.plugins.plugins['worldkeep'].world.maker.busy`, 100); console.log('note  pictures made again in', ((Date.now() - t0) / 1000).toFixed(1), 's'); await wait(5); await shot('flat');
  check('all of the map is in view', await js(`(()=>{const s=${G}.back,c=${S}.querySelector('canvas');return s.lon===0&&s.lat===0&&s.zoom<1})()`));
  check('it has places on it', await js(`${G}.state.shown.length`) > 10);
  await js(`${G}.go(-10,40,4);1`); await wait(3); await shot('flat-close'); await js(`${G}.go(-10,40,14);1`); await wait(3); await shot('flat-closer');
  // Where one clicks is where a pin goes: a place's own pin is under its own spot.
  check('layers can be chosen', await js(`(async()=>{const s=${S};s.querySelector('#layers').click();await sleep(200);const n=[...s.querySelectorAll('.cast.on .found button')].map(b=>b.textContent);for(const w of ['Day and Night','Currents','Ley Lines','Region colours and names']){const b=[...s.querySelectorAll('.cast.on .found button')].find(b=>b.textContent.replace('✓ ','').startsWith(w));if(b&&!b.classList.contains('in')){b.click();await sleep(100)}}return n.join(', ')})()`).then(n => (console.log('note  layers:', n), !/Stars|Moon|Sun/.test(n))));
  await js(`${S}.querySelector('#layers').click();${G}.go(0,0,0.01);1`); await wait(3); await shot('flat-layers');
  await js(`${G}.events(300);1`); await wait(2); await shot('flat-event');
  await js(`${S}.querySelector('#rule').click();1`);
  const click = (x, y) => js(`(()=>{const c=${S}.querySelector('canvas'),r=c.getBoundingClientRect(),o={clientX:r.left+r.width*${x},clientY:r.top+r.height*${y},pointerId:1,button:0,bubbles:true};c.setPointerCapture=()=>{};for(const t of ['pointermove','pointerdown','pointerup'])c.dispatchEvent(new PointerEvent(t,o));return 1})()`);
  await click(.3, .5); await click(.6, .5); await wait(.5); await shot('flat-measure'); const said = await js(`${S}.querySelector('.tally.on').textContent`), z = await js(`(()=>{const c=${S}.querySelector('canvas');return .3*c.clientWidth/(Math.min(c.clientWidth,c.clientHeight)*.44*${G}.back.zoom)/2/Math.PI*20000})()`);
  check(`a line measures what it should (${Math.round(z)} km: ${said.slice(0, 60)})`, Math.abs(parseFloat(said.replace(/,/g, '')) - z) < z * .03); await js(`${S}.querySelector('#rule').click();1`);
  await js(`${G}.go(500,500,2);1`); await wait(1); check('one can’t lose the map off the edge', await js(`(()=>{const b=${G}.back;return Math.abs(b.lon)<=Math.PI&&Math.abs(b.lat)<=Math.PI/2})()`)); await shot('flat-corner');
  // Journeys, and a part of the map saved as a picture.
  await js(`${G}.follow(['Thesis']);1`); await wait(.5);
  // Between one event and the next is where people are on their way.
  console.log('note  a journey at', await js(`(async()=>{const g=${G},n=g.story.n;for(let i=Math.floor(n*.6);i<n-1;i++)for(const f of [.35,.5,.65,.8]){g.events(i+f);if(g.story.trips.some(t=>t[3]&&t[2]>.25&&t[2]<.85))return i+f+' of '+n}return 'none of '+n})()`));
  console.log('note  journeys:', await js(`JSON.stringify(${G}.story.trips.slice(0,3))`)); await wait(2.5); await shot('flat-journey'); check('a journey under way is shown', await js(`[...${S}.querySelectorAll('.ways path')].some(p=>(p.getAttribute('d')||'').length>20)`));
  const pic = await js(`(async()=>{const c=HTMLAnchorElement.prototype.click;let got;HTMLAnchorElement.prototype.click=function(){got={n:this.download,url:this.href}};try{const k=${E}.crop;k.set([0.468,0.286],.6,.4);await sleep(800);await k.keep();for(let i=0;i<150&&!got;i++)await sleep(100)}finally{HTMLAnchorElement.prototype.click=c}
    if(!got)return null;const d=new Uint8Array(await(await fetch(got.url)).arrayBuffer());let s='';for(let k=0;k<d.length;k+=30000)s+=String.fromCharCode(...d.subarray(k,k+30000));return {n:got.n,png:btoa(s)}})()`);
  check(`a part of it can be saved as a picture: ${pic?.n}`, !!pic); if (pic) writeFileSync(join(out, 'saved-map.png'), Buffer.from(pic.png, 'base64')); await js(`${S}.querySelector('#crop').click();1`);
  // A real pin, placed by hand.
  await js(`${G}.follow([]);${G}.go(0,0,1);1`); await wait(1); await js(`${G}.go(0,0,1);1`); await js(`app.commands.executeCommandById('worldkeep:new-pin');1`); await until(`!!document.querySelector('.modal')`); await wait(.5);
  await js(`(()=>{const r=[...document.querySelectorAll('.modal .wb-row')];r[0].click();return 1})()`); await wait(.5); await js(`(()=>{const b=[...document.querySelectorAll('.modal button')].find(b=>/^(Place|Pin|Next|Choose)/.test(b.textContent)&&!b.disabled);b?.click();return 1})()`); await wait(.8); const had = JSON.parse(readFileSync(join(vault, 'Worldkeep/Pins.json'), 'utf8')).pins;
  const mid = await js(`(()=>{const b=${G}.back;return [.5+b.lon/2/Math.PI,b.lat,b.zoom]})()`); console.log('note  looking at', JSON.stringify(mid)); await click(.5, .5); await wait(1.5); const got = JSON.parse(readFileSync(join(vault, 'Worldkeep/Pins.json'), 'utf8')).pins.at(-1); check(`a click in the middle pins the middle: ${JSON.stringify(got)}`, had.length + 1 === JSON.parse(readFileSync(join(vault, 'Worldkeep/Pins.json'), 'utf8')).pins.length && Math.hypot(got.at[0] - mid[0], got.at[1] - (.5 - mid[1] / Math.PI)) < .002); await shot('flat-pinned');
  await wait(4); check('the website’s page is flat too', page().d.flat === true);
  await open(); await press('Globe'); await press('Save'); await until(`!${card}`); await wait(1); await until(`!app.plugins.plugins['worldkeep'].world.maker.busy`, 100); await wait(3); await shot('back'); check('it is a globe again', await js(`!${G}.back||${G}.back.zoom>=.7`));
});
