// Every kind of edit on the globe and timeline in a copy of a vault, each undone again.
// node --experimental-websocket scripts/try-edits.mjs <copy of a vault> <folder for the pictures>
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, add, send, out }) => {
  const G = `app.workspace.getLeavesOfType('worldkeep-globe')[0]?.view?.live?.el?.globe`;
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`!!${G}&&${G}.state.shown.length>0`); await wait(3); await js(`${G}.go(-0.17/Math.PI*180,0.7/Math.PI*180,5.2);1`); await wait(3);
  // Everything below is done to the vault and undone again, and must leave every file as it was.
  const read = `Promise.all(app.vault.getFiles().filter(f=>/^(md|json|html)$/.test(f.extension)).map(async f=>[f.path,await app.vault.read(f)]))`, all = () => js(`${read}.then(l=>JSON.stringify(l))`);
  // They are compared where they are, as handing every note over each time is slow.
  // Pages written by an earlier Worldkeep are brought up to date first, as they would be by the first change.
  // The website's own files follow by themselves after an update, so that is given time to finish.
  await wait(20);
  await js(`app.commands.executeCommandById('worldkeep:website');1`); await until(`[...document.querySelectorAll('.notice')].some(n=>/Undo/.test(n.textContent))`, 40); await js(`document.querySelectorAll('.notice').forEach(n=>n.remove());1`); await wait(2);
  await js(`${read}.then(l=>{window.trialFirst=l;return 1})`);
  // The website's page of the globe follows by itself a while later, so it is left out. scripts/try-world.mjs looks at that.
  // The timeline's page follows too, a second or two after each change, so what is undone is given that long to settle.
  const asBefore = async what => { let odd; for (let i = 0; i < 16; i++) { odd = await js(`${read}.then(l=>{const a=new Map(window.trialFirst),b=new Map(l);return [...new Set([...a.keys(),...b.keys()])].filter(k=>k!=='Locations/All Nimria.md'&&!k.startsWith('ZoomMap/')&&a.get(k)!==b.get(k))})`); if (!odd.length) break; await wait(.5); } await wait(1.2); await until(`${G}?.state.shown.length>0`); check(what + (odd.length ? ' ' + odd.slice(0, 5) : ''), !odd.length); };
  await js(`app.workspace.getLeavesOfType('markdown').forEach(l=>l.detach());1`); await wait(.5); await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await wait(1);
  const V = `app.workspace.getLeavesOfType('worldkeep-globe')[0].view`, bar = `${V}.contentEl.querySelector('.worldkeep-bar')`, said = () => js(`${bar}.textContent`);
  const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1, buttons: type === 'mousePressed' ? 1 : 0 }); };
  const type = text => send('Input.insertText', { text }), undo = async () => { const was = await said(); await js(`[...${bar}.querySelectorAll('button')].find(b=>b.textContent=='Undo').click()`); await until(`${bar}.textContent!==${JSON.stringify(was)}`); await wait(0.3); };
  const middle = await js(`(()=>{const r=${V}.live.holder.getBoundingClientRect();return [r.left+r.width*.5,r.top+r.height*.5]})()`);
  const press = text => js(`[...document.querySelectorAll('.wb-card button')].find(b=>b.textContent.trim()===${JSON.stringify(text)}).click()`), card = `document.querySelector('.wb-card')`;

  const pinOf = n => js(`${V}.plugin.world.state().then(async s=>{const g=await s.globe(),x=g.pins.find(p=>p.n===${JSON.stringify(n)});if(!x&&${JSON.stringify(n)}==='Darth')window.odd=[g.pins.length,s.pins.length,s.index.all.length,s.pins.filter(p=>/Darth/.test(p.place)),s.index.find('Darth'),s.index.world,s.problem,app.vault.getMarkdownFiles().length];return x})`);
  // A new place, by hand
  await js(`${V}.editor.newPin();1`); await until(`!!${card}`); await type('Trial Tower'); await wait(0.2); await js(`${card}.querySelector('.wb-row').click()`); await wait(0.2); await shot('new-pin');
  await press('Next'); await until(`/New Place/.test(${card}?.textContent??'')`); await wait(.3); check('its name is filled in', await js(`${card}.querySelector('[aria-label="Name"]').value`) === 'Trial Tower'); await press('Save'); await until(`!${card}`); await until(`/^Click where/.test(${bar}.textContent)`); await wait(.3); await click(...middle); await until(`/is pinned/.test(${bar}.textContent)`); await wait(0.5); await shot('pinned'); console.log('note ', await said());
  check('a new place is on the globe with its note', !!await pinOf('Trial Tower') && await js(`app.vault.getMarkdownFiles().some(f=>f.basename==='Trial Tower')`));
  await undo(); await asBefore('a new pin and its note can be undone');
  // Moving and deleting
  const darth = await pinOf('Darth'); if (!darth) console.log('note  no Darth', await js(`JSON.stringify(window.odd)`), await js(`${V}.plugin.world.state().then(s=>s.globe()).then(g=>JSON.stringify([g.pins.length,g.pins.slice(0,3)]))`));
  await js(`${V}.editor.edit({do:'move',...${JSON.stringify(darth)}});1`); await until(`/^Click where/.test(${bar}.textContent)`); await click(middle[0] + 30, middle[1] + 10); await until(`/is moved/.test(${bar}.textContent)`); const moved = await pinOf('Darth'); if (!moved) console.log('note  not after the move', await js(`JSON.stringify(window.odd)`), await said(), await js(`${V}.plugin.world.state().then(s=>s.globe()).then(g=>JSON.stringify([g.pins.length,g.pins.filter(p=>/Darth/.test(p.p??p.n)).slice(0,3)]))`)); check('a pin moves', moved.u !== darth.u); await undo(); await asBefore('a moved pin goes back');
  await js(`${V}.editor.edit({do:'delete',...${JSON.stringify(darth)}});1`); await until(`!!document.querySelector('.wb-card')`); await js(`[...document.querySelectorAll('.wb-card button')].find(b=>b.textContent==='Just the Pin').click()`); await until(`/is deleted/.test(${bar}.textContent)`); check('a pin is deleted', !await pinOf('Darth')); await undo(); await asBefore('a deleted pin comes back');

  // Changing a place: its name, sort and days
  const brun = await pinOf('Brunvik'); await js(`${V}.editor.edit({do:'change',...${JSON.stringify(brun)}});1`); await until(`!!${card}`); await wait(0.3); await shot('edit-place');
  await js(`(()=>{const i=${card}.querySelector('[aria-label=Name]');i.value='Brunvik Trial';i.dispatchEvent(new Event('input'));const s=${card}.querySelector('select');s.value='city';s.onchange();${card}.querySelector('.wb-day-said').click();const y=${card}.querySelector('input[type=number]');y.value=+y.value-1;y.onchange()})()`); await press('Save');
  await until(`/is now called/.test(${bar}.textContent)||!!${card}?.querySelector('.wb-card-bad').textContent`, 25); console.log('note ', await said(), await js(`${card}?.querySelector('.wb-card-bad').textContent??''`));
  let now; for (let i = 0; i < 20 && !(now = await pinOf('Brunvik Trial')); i++) await wait(.25); const left = JSON.parse(await all()).filter(([, t]) => /\[\[Brunvik[\]|#]/.test(t)).map(x => x[0]); if (left.length || now?.c !== 'city') console.log('note ', left.slice(0, 5), JSON.stringify(now), JSON.stringify(brun)); check('a place gets its new name, sort and day everywhere', !!now && now.c === 'city' && now.s === brun.s - 360 && now.e === brun.e && now.u === brun.u && !JSON.parse(await all()).some(([, t]) => /\[\[Brunvik[\]|#]/.test(t)));
  await undo(); await wait(0.5); await asBefore('a changed place goes back');

  // Paths
  for (const w of ['road', 'river', 'sea']) {
    const l = await js(`${V}.plugin.world.state().then(s=>s.globe()).then(g=>g.layers.find(l=>l.w==='${w}'))`), i = l.l.findIndex(x => x.n), of = { w, i, u: l.l[i].u }, u = [0.45, 0.3, 0.46, 0.31, 0.47, 0.3];
    for (const [what, a] of [['drawn', { do: 'save', w, z: 1, n: 'Trial "Way" & Co', u }], ['changed', { do: 'save', w, n: l.l[i].n, e: 1, u, of }], ['renamed', { do: 'save', w, n: 'Trial', all: true, u: of.u, of }], ['deleted', { do: 'delete', of }], ['made another kind', { do: 'save', w: w === 'road' ? 'river' : 'road', n: 'Trial', u, of }]]) {
      await js(`${V}.editor.say();${V}.editor.path(${JSON.stringify(a)});1`); await until(`${bar}.textContent!==''`); const s = await said(); if (!/added to|changed in|deleted from/.test(s)) check(`a ${w} is ${what}: ${s}`, false); else await undo();
    }
  }
  await asBefore('roads, rivers and sea routes can be drawn, changed, renamed and deleted, and all undone');

  // A layer from a file, with and without its picture
  const choose = files => js(`(()=>{const make=document.createElement.bind(document),F=${JSON.stringify(files)}.map(([n,t,type])=>new File([t],n,{type}));const was=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){if(this.type!=='file')return was.call(this);HTMLInputElement.prototype.click=was;const d=new DataTransfer();F.forEach(f=>d.items.add(f));this.files=d.files;this.onchange()};${V}.editor.say();${V}.editor.edit({do:'layer'})})()`);
  const svg = '<meta name="starts" content="on"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><g fill="none" stroke="#f0f" stroke-width="1"><polyline points="10,10 50,20 90,15"/></g></svg>';
  await choose([['Trial Layer.html', svg, 'text/html']]); await until(`${bar}.textContent!==''`); await wait(1); console.log('note ', await said());
  check('a layer can be added', await js(`${V}.plugin.world.state().then(s=>s.globe()).then(g=>{const l=g.layers.find(l=>l.n==='Trial Layer');return !!l&&!l.e&&l.l.length===1})`)); await shot('layer'); await undo(); await asBefore('and taken away again');
  await choose([['Broken.html', '<p>nothing here</p>', 'text/html']]); await until(`${bar}.textContent!==''`); check('a file that is no layer is turned away: ' + await said(), await js(`!app.vault.getFileByPath('Worldkeep/Map Layers/Broken.html')`)); await asBefore('and left out');

  // A flat map: what would be saved is caught on its way
  const flat = await js(`(async()=>{const c=HTMLAnchorElement.prototype.click;let got;HTMLAnchorElement.prototype.click=function(){got={n:this.download,url:this.href}};try{const k=${V}.live.el.crop;k.set([0.468,0.286],1500,1000);await new Promise(r=>setTimeout(r,800));await k.keep();for(let i=0;i<150&&!got;i++)await new Promise(r=>setTimeout(r,100))}finally{HTMLAnchorElement.prototype.click=c}
    if(!got)return null;const b=await (await fetch(got.url)).blob(),i=await createImageBitmap(b),d=new Uint8Array(await b.arrayBuffer());let s='';for(let k=0;k<d.length;k+=30000)s+=String.fromCharCode(...d.subarray(k,k+30000));return {n:got.n,w:i.width,h:i.height,png:btoa(s)}})()`);
  check(`a flat map is saved as ${flat?.n}, ${flat?.w} by ${flat?.h}`, flat?.w > 1000 && flat.n.endsWith('.png')); if (flat) writeFileSync(join(out, 'flat.png'), Buffer.from(flat.png, 'base64'));
  await js(`document.activeElement?.blur();1`);

  // Live: a note written elsewhere shows by itself
  const day = 'Time Line/The Serahic Ages/1354-01-13.md', old = await js(`app.vault.read(app.vault.getFileByPath('${day}'))`), n = () => js(`${V}.plugin.world.state().then(s=>s.line.page.days.find(d=>d.p.includes('${day.slice(0, -3)}')).v.length)`), had = await n(), el = `${V}.live.el`;
  await js(`window.wbWas=${el};app.vault.process(app.vault.getFileByPath('${day}'),t=>t.replace('## Events','## Events\\n- Something new happens | [[Darth]]'));1`);
  console.log('note  the globe followed a change in a note after', await until(`${el}!==window.wbWas`), 's'); check('a new event is read', await n() === had + 1);
  await js(`app.vault.modify(app.vault.getFileByPath('${day}'),${JSON.stringify(old)})`); await asBefore('and gone again');

  // A new day on the timeline
  await js(`app.commands.executeCommandById('worldkeep:open-timeline');1`); await until(`!!app.workspace.getLeavesOfType('worldkeep-timeline')[0]?.view.live?.el`); await wait(2.5); await js(`app.commands.executeCommandById('worldkeep:new-entry');1`); await until(`!!${card}`); await wait(0.3);
  await type('The trial of [[hoodw'); await wait(0.3); await shot('new-entry'); check('names are offered while typing', await js(`!!${card}.querySelector('.wb-offers .is-on')?.textContent.startsWith('Hoodwink')`));
  for (const t of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: t, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await type(' begins in [[Darth]].');
  await add('Event'); await js(`(()=>{const i=${card}.querySelector('input[placeholder^="In a few"]');i.value='A trial';i.oninput();const g=[...${card}.querySelectorAll('.wb-grid button:not(.has-note)')].pop();g.click()})()`); await press('Save'); await until(`!${card}`);
  const made = JSON.parse(await all()).find(([, t]) => t.includes('## Events\n- A trial | [[Darth]]')); check('a new day is written: ' + made?.[0], /^---\ntype: day\ncalendar: Serahic\nday: \d+-\d\d-\d\d\n---\nThe trial of \[\[Hoodwink\]\] begins in \[\[Darth\]\]\.\n/.test(made?.[1])); await wait(2.5); await shot('new-day');
  await js(`[...document.querySelectorAll('.notice button')].filter(b=>b.textContent==='Undo').pop().click();1`); await wait(1); await asBefore('it can be undone, and nothing else was touched');

  // Every pin must stand for the very same note after notes and folders were renamed and moved.
  const FIND = `const T=s=>s.normalize('NFC').toLowerCase(),L=p=>p.slice(p.lastIndexOf('/')+1);const all=()=>app.vault.getMarkdownFiles().map(f=>[f.path.slice(0,-3),f]).sort((a,b)=>a[0].split('/').length-b[0].split('/').length||(a[0]<b[0]?-1:1));
    const pins=async()=>{const l=all();return JSON.parse(await app.vault.adapter.read('Worldkeep/Pins.json')).pins.map(p=>p.place==null?p.name:(l.find(x=>T(x[0])===T(p.place))??l.find(x=>T(L(x[0]))===T(L(p.place)))??[])[1])};`;
  if (await js(`!!app.vault.getFileByPath('Worldkeep/Pins.json')`)) {
    const result = await js(`(async()=>{${FIND}const was=await pins(),out=[was.length+' pins'],nap=s=>new Promise(r=>setTimeout(r,s*1000));
      const go=async(what,from,to)=>{const f=app.vault.getAbstractFileByPath(from);if(!f){out.push('MISSING '+from);return}await app.fileManager.renameFile(f,to);let bad=1;for(let i=0;i<40&&bad;i++){await nap(.15);const now=await pins();bad=now.filter((x,i)=>x!==was[i]).length+(now.length!==was.length)}out.push((bad?'BAD '+bad+' ':'')+what)};
      const file=n=>app.vault.getMarkdownFiles().find(f=>f.basename===n).path,dir=p=>p.slice(0,p.lastIndexOf('/'));
      const frost=file('Frostvik');await go('a note renamed',frost,dir(frost)+'/Frostvik the Cold.md');
      const tully=file('Tully');await go('a note moved','Home.md','Lore/Home.md');await go('a note moved to another folder',file('Foxrun'),'Lore/Foxrun.md');
      await go('a name taken from another note',file('Foxrun'),'Darth.md');
      const land='Locations/Nimria/The Waste';await go('a folder of a whole land renamed',land,'Locations/Nimria/The Cold Waste');
      await go('its own note renamed','Locations/Nimria/The Cold Waste/The Waste.md','Locations/Nimria/The Cold Waste/The Cold Waste.md');
      return out.join('; ')})()`);
    check('pins follow renames: ' + result, !/BAD|MISSING/.test(result));
  } else console.log('note  this vault has no file of pins');
});
