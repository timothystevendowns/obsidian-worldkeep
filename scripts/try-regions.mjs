// Regions with maps of their own, in a copy of a vault: goes from the world to each and back, follows someone off a map, draws and undoes a path on one, renames it, and deletes a pin or the place itself.
// npm run try:regions <copy of a vault> <folder for the pictures>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault }) => {
  const J = JSON.stringify, W = `app.plugins.plugins['worldkeep']`, GV = `app.workspace.getLeavesOfType('worldkeep-globe')[0].view`, G = `${GV}.live.page`, card = `document.querySelector('.wb-card')`, bar = `${GV}.contentEl.querySelector('.worldkeep-bar')`;
  const press = (at, t) => js(`(()=>{const b=[...${at}.querySelectorAll('button')].find(b=>b.textContent.trim()===${J(t)});if(!b||b.disabled)return 0;b.click();return 1})()`), pins = () => JSON.parse(readFileSync(join(vault, 'Worldkeep/Pins.json'), 'utf8')).pins, turn = async n => { await press(`${GV}.crumbs`, n); await until(`${GV}.live.page?.state.shown.length>3&&${GV}.live.shows===${GV}.live.on&&!${W}.world.maker.busy`, 100); await wait(3); };
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`${GV}.live.page?.state.shown.length>0&&!${W}.world.maker.busy`, 100); await wait(3); await shot('world');
  check('nothing is laid over the world', await js(`${W}.world.state().then(s=>s.globe()).then(g=>g.maps.length===0&&g.pictures.length===2&&g.pins.filter(p=>p.t).length)`) > 10);
  const day = () => js(`${G}.back.day`), today = await day();
  await js(`${G}.go(-14,38,4);1`); await wait(2.5); await shot('world-close');
  const names = await js(`${GV}.crumbs.textContent`); check('its maps are named: ' + names, ["N'garba", 'The Waste', 'The Western Realm'].every(n => names.includes(n)));
  for (const n of ['The Waste', "N'garba", 'The Western Realm', 'The Mirror Sea']) {
    if (n !== 'The Mirror Sea') await turn('Nimria'); await turn(n); await shot(n.replace(/\W/g, ''));
    const g = await js(`${W}.world.state().then(s=>s.globe(${GV}.live.on)).then(g=>({pins:g.pins.length,ways:g.layers.map(l=>l.n+' '+l.l.length+(l.e?' '+l.e:'')).join(),tint:g.pins.filter(p=>p.t).length,self:g.pins.some(p=>p.m&&p.n===g.name),go:Object.values(g.paths).flat().filter(e=>e.x!=null).length,trips:g.events.flatMap(e=>e.go).length}))`);
    console.log('note ', n, J(g)); check(`${n} has pins and paths of its own`, g.pins > 30 && /Rivers [1-9]/.test(g.ways) && !/can.t|isn.t/.test(g.ways) && !g.self);
  }
  await turn('Nimria'); check('the world is at the day it was: ' + [today, await day()], Math.abs(today - await day()) < 1e-3); await turn('The Western Realm'); await js(`${G}.go(0,0,1.6);1`); await wait(2); await shot('realm-close');
  // Someone who leaves for somewhere off the map isn't shown on it until they are back.
  const off = await js(`(async()=>{const g=await ${W}.world.state().then(s=>s.globe(${GV}.live.on));for(const [p,l] of Object.entries(g.paths))for(let i=0;i<l.length-1;i++)if(l[i].x!=null&&l[i+1].d>l[i].x+30)return [p.split('/').pop(),i,l[i].d,l[i].x,l[i+1].d];return null})()`); console.log('note  goes off the map:', J(off));
  await js(`${G}.follow([${J(off[0])}]);1`); await wait(1); const men = () => js(`(()=>{const l=[...${GV}.live.el.shadowRoot.querySelectorAll('.ways .man')];return l.length+' '+l.filter(x=>x.style.display!=='none').length})()`), halt = () => js(`(()=>{const b=${GV}.live.el.shadowRoot.querySelector('#play');if(b.title==='Pause')b.click();return 1})()`); await halt();
  await js(`${G}.events(${off[1]});1`); await wait(1.5); const here = await men(); await shot('follow-here'); await js(`${G}.events(${off[1]}+.5);1`); await wait(1.5); const away = await men(); await shot('follow-away'); check(`they are there, and then away: ${here} / ${away}`, / 1$/.test(here) && / 0$/.test(away)); await js(`${G}.follow([]);1`); await wait(.5);
  // A road
  const road = 'Worldkeep/Map Layers/The Western Realm/Roads.html', file = () => readFileSync(join(vault, road), 'utf8'), was = file(), world = readFileSync(join(vault, 'Worldkeep/Map Layers/Roads.html'), 'utf8');
  await js(`${GV}.editor.path({do:'save',w:'road',z:0,n:'Trial Road',e:0,all:false,u:[.3,.3,.4,.45,.5,.5],of:null});1`); await until(`/Trial Road is added/.test(${bar}.textContent)`, 20); await wait(1); await shot('road');
  check('a road goes on this map alone', /id="Trial Road"/.test(file()) && readFileSync(join(vault, 'Worldkeep/Map Layers/Roads.html'), 'utf8') === world); await press(bar, 'Undo'); await wait(1.5); check('and can be undone', file() === was);
  // Only the pin, then the place
  const T = 'Vigil Fall', count = () => pins().filter(p => (p.place ?? '').split('/').pop() === T).length, n = count(), del = async () => { await js(`${W}.world.state().then(s=>s.globe(${GV}.live.on)).then(g=>{const p=g.pins.find(p=>p.n===${J(T)});${GV}.editor.edit({do:'delete',n:p.n,p:p.p,k:p.k,u:p.u,v:p.v,c:null,t:null})})`); await until(`!!${card}`); await wait(.4); };
  await del(); await shot('ask'); console.log('note ', await js(`${card}.textContent`)); await press(card, 'Cancel'); await wait(.5); check('nothing goes if one thinks better of it', count() === n);
  await del(); await press(card, 'Just the Pin'); await until(`/The pin of ${T} is deleted/.test(${bar}.textContent)`, 20); check(`only this map’s pin goes: ${n} to ${count()}`, count() === n - 1 && await js(`!!app.metadataCache.getFirstLinkpathDest(${J(T)},'')`)); await press(bar, 'Undo'); await wait(2); check('and comes back', count() === n);
  await del(); await press(card, 'The Place Too'); await wait(3); console.log('note ', await js(`(${card}??${bar}).textContent`)); await shot('razed');
  if (await js(`!${card}`)) { check('the place goes from every map', count() === 0 && await js(`!app.vault.getMarkdownFiles().some(f=>f.basename===${J(T)})`)); await press(bar, 'Undo'); await wait(3); check('and comes back to all of them', count() === n && await js(`app.vault.getMarkdownFiles().some(f=>f.basename===${J(T)})`)); } else await press(card, 'Cancel');
  // A new name
  const f = `app.vault.getFileByPath('Locations/Nimria/The Western Realm/The Mirror Sea/The Mirror Sea.md')`; await js(`app.fileManager.renameFile(${f},'Locations/Nimria/The Western Realm/The Mirror Sea/The Trial Sea.md')`); await wait(4);
  check('pins and paths keep to a map that is renamed', pins().filter(p => p.in === 'The Trial Sea').length > 30 && /name="map" content="The Trial Sea"/.test(readFileSync(join(vault, 'Worldkeep/Map Layers/The Mirror Sea/Roads.html'), 'utf8')));
});
