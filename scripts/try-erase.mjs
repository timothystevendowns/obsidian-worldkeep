// Right clicks and deleting, in a copy of a vault: everything deleted here is put back again.
// npm run try:erase <copy of a vault> <folder for the pictures>
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check }) => {
  const J = JSON.stringify, view = k => `app.workspace.getLeavesOfType('worldkeep-${k}')[0]?.view`, card = `[...document.querySelectorAll('.wb-card')].pop()`, P = view('sessions'), page = `${P}.page`;
  const press = (at, t) => js(`(()=>{const b=[...${at}.querySelectorAll('button')].find(b=>b.textContent.trim()===${J(t)});if(!b||b.disabled)return 0;b.click();return 1})()`), shut = async () => { await until(`!document.querySelector('.wb-card')`, 25); await wait(.8); };
  const all = () => js(`Promise.all(app.vault.getFiles().map(async f=>[f.path,/^(md|json)$/.test(f.extension)?await app.vault.read(f).catch(()=>null):String(f.stat.size)])).then(l=>JSON.stringify(l.filter(x=>x[1]!=null).sort((a,b)=>a[0]<b[0]?-1:1)))`), first = await all();
  const differ = async () => { const a = new Map(JSON.parse(first)), b = new Map(JSON.parse(await all())); return [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k)); }, asBefore = async what => { let o; for (let i = 0; i < 20; i++) { o = await differ(); if (!o.length) break; await wait(.3); } check(what + (o.length ? ' ' + o.slice(0, 5) : ''), !o.length); };
  const show = async (k, open = k) => { await js(`app.commands.executeCommandById('worldkeep:open-${open}');1`); await until(`${view(k)}?.list?.querySelectorAll('[data-note]').length>0`, 40); await wait(.5); };
  // What a right click offers on a row, or on the empty part of the list
  const right = async (k, note) => { await js(`(()=>{const l=${view(k)}.list,b=${note == null ? 'l' : `[...l.querySelectorAll('[data-note]')].find(b=>b.dataset.note===${J(note)})`};b.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:200}));return 1})()`); await wait(.3); return JSON.parse(await js(`JSON.stringify([...document.querySelectorAll('.menu .menu-item-title')].map(x=>x.textContent))`)); };
  const choose = t => js(`(()=>{const i=[...document.querySelectorAll('.menu .menu-item')].find(x=>x.textContent===${J(t)});if(!i)return 0;i.click();return 1})()`), away = () => js(`(()=>{document.querySelectorAll('.menu').forEach(m=>m.remove());return 1})()`);
  await js(`app.vault.setConfig('nativeMenus',false);1`); await show('sessions');
  const ron = await js(`${P}.people.find(x=>x.name==='Ron').path`); await js(`${P}.meet(${J(ron)})`); await wait(.4);
  // Right clicks, and deleting one of everything
  const erase = async (k, note, what) => {
    const l = await right(k, note); check(`${what}: ${l}`, l.includes('Edit') && l.includes('Show Obsidian note') && l.some(x => x.startsWith('New ')) && l.at(-1) === 'Delete'); if (what === 'a character') await shot('menu'); await choose('Delete'); await until(`!!${card}`, 10); await wait(.3); console.log('note ', await js(`${card}.querySelector('.wb-card-body').textContent`)); await shot('delete-' + k); await press(card, 'Delete'); await shut(); await wait(.5);
    check(`${what} is deleted: ${await js(`${view(k)}.foot.textContent`)}`, !(await js(`[...${view(k)}.list.querySelectorAll('[data-note]')].some(b=>b.dataset.note===${J(note)})`)) && (await differ()).length > 0); await press(`${view(k)}.foot`, 'Undo'); await asBefore('and put back');
  };
  const path = (k, name) => js(`[...${view(k)}.list.querySelectorAll('[data-note]')].map(b=>b.dataset.note).find(p=>p.split('/').at(-1)===${J(name)})`);
  await erase('sessions', ron, 'a player'); await js(`${P}.look('Campaign 06 - The Waste')`); await wait(.4); await erase('sessions', await js(`${P}.p.sessions.filter(n=>n.session.campaign==='Campaign 06 - The Waste').at(-1).path`), 'a session'); await erase('sessions', 'Campaign 06 - The Waste', 'a campaign');
  await show('characters'); await erase('characters', await path('characters', 'Hoodwink'), 'a character'); const free = await right('characters'); check(`the empty part of a list: ${free}`, free.join() === 'New character'); await away();
  await show('items'); await erase('items', await js(`${view('items')}.all.find(t=>${view('items')}.state.line.moves.some(m=>m.whom===t.path)).path`), 'an item'); await show('lore'); await erase('lore', await js(`${view('lore')}.all[3].path`), 'lore');
  await show('factions'); await erase('factions', await path('factions', 'Armies') ?? await js(`${view('factions')}.list.querySelector('[data-note]').dataset.note`), 'a faction');
  await show('places'); await js(`${view('places')}.choose(${view('places')}.all.find(x=>x.name==='Grimshaw'||x.name==='Darth').path)`); await wait(.4); await erase('places', await js(`${view('places')}.at`), 'a place');
  await js(`${view('places')}.choose(${view('places')}.all.find(x=>x.name==='Darth').path)`); await wait(.3); await js(`${view('places')}.change();1`); await until(`!!${card}`); await wait(.4); await shot('place-card'); check('and its card can delete it', await js(`[...${card}.querySelectorAll('button')].some(b=>b.textContent==='Delete')`)); await press(card, 'Cancel');
  await show('beasts'); const beast = await js(`${view('beasts')}.all.find(r=>r.kind==='monster'&&r.blocks.length&&!${view('beasts')}.sessions.some(n=>n.session.awards.some(a=>a.name===r.name))).path`); await erase('beasts', beast, 'a beast');
  const used = await js(`${view('beasts')}.all.find(r=>r.kind==='monster'&&${view('beasts')}.sessions.some(n=>n.session.awards.some(a=>a.name===r.name))).path`); await right('beasts', used); await choose('Delete'); await wait(1); check(`one that a session has can’t go: ${await js(`${view('beasts')}.foot.textContent`)}`, /Take it out/.test(await js(`${view('beasts')}.foot.textContent`)));
  await asBefore('nothing is left changed');
});
