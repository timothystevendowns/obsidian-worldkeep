// The Sessions tab in a copy of a vault: looks at it, changes and adds sessions, and undoes it all again.
// node --experimental-websocket scripts/try-sessions.mjs <copy of a vault> <folder for the pictures>
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, send }) => {
  const all = () => js(`Promise.all(app.vault.getFiles().filter(f=>/^(md|json|html)$/.test(f.extension)&&!f.path.startsWith('ZoomMap/')&&!/Time Line\.md$|All Nimria/.test(f.path)).map(async f=>[f.path,await app.vault.read(f)])).then(l=>JSON.stringify(l.sort((a,b)=>a[0]<b[0]?-1:1)))`), first = await all();
  const changed = async () => { const a = new Map(JSON.parse(first)), b = new Map(JSON.parse(await all())); return [...new Set([...a.keys(), ...b.keys()])].filter(k => a.get(k) !== b.get(k)); };
  const asBefore = async what => { const odd = await changed(); check(what + (odd.length ? ' ' + odd.slice(0, 6) : ''), !odd.length); };
  const V = `app.workspace.getLeavesOfType('worldkeep-sessions')[0].view`, page = `${V}.page`, foot = `${V}.foot`;
  const press = t => js(`[...${foot}.querySelectorAll('button')].find(b=>b.textContent==='${t}').click()`), type = text => send('Input.insertText', { text }), undo = async () => { const was = await js(`${foot}.textContent`); await press('Undo'); await until(`${foot}.textContent!==${JSON.stringify(was)}&&!${V}.busy`); };
  const enter = async () => { for (const t of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: t, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await wait(0.2); };
  const text = async p => js(`app.vault.read(app.vault.getFileByPath(${JSON.stringify(p)}))`), saved = () => until(`/^(Saved|“|This|Nobody|Give)/.test(${foot}.textContent)&&!${V}.busy`);
  const stats = `app.workspace.getLeavesOfType('worldkeep-statistics')[0].view.page`;
  await js(`app.commands.executeCommandById('worldkeep:open-statistics');1`); await until(`${stats}.querySelectorAll('.wb-chart').length===8`); await wait(0.5); await shot('statistics');
  check('the charts are the ones in the Statistics note', await js(`(async()=>{const f=app.vault.getFileByPath('Playing The Game/Statistics/Statistics.md'),t=await app.vault.read(f);return [...${stats}.querySelectorAll('.wb-chart')].slice(0,7).every(c=>{const m=t.split('data-chart="'+c.dataset.chart+'">')[1].split('\\n\\n')[0],d=new DOMParser().parseFromString('<div>'+m,'text/html');return d.body.textContent.replace(/\\s/g,'')===c.textContent.replace(/\\s/g,'')})})()`));
  await js(`${stats}.scrollTop=1e6`); await wait(0.3); await shot('who-played');

  check('statistics has no list beside it', await js(`!${stats}.closest('.wb-panes').querySelector('.wb-side').isShown()`));
  await js(`app.commands.executeCommandById('worldkeep:open-sessions');1`); await until(`!!${page}?.querySelector('h2')`); await wait(0.4); check('it opens on the campaign that was played last', await js(`!${page}.querySelector('.wb-chart')&&!!${V}.list.querySelector('.is-on')&&/Last Batch/.test(${page}.querySelector('h2').textContent)`));

  // An old session: its title, a number and who shared
  const old = 'Playing The Game/Campaigns And One Shots/Campaign 06 - The Waste/Session 18 - The Wrath of Brynn Part 1'; await js(`${V}.choose('${old}');${V}.alter()`); await wait(0.4); await shot('session');
  await js(`(()=>{const t=${page}.querySelector('.wb-title');t.value='A Trial';t.oninput();const n=${page}.querySelector('.wb-awards tbody input');n.value=+n.value+1;n.oninput();const k=${page}.querySelector('.wb-awards tbody details input');k.checked=false;k.onchange()})()`); await wait(0.2); await shot('session-changed');
  await press('Save'); await saved(); console.log('note ', await js(`${foot}.textContent`)); const now = 'Playing The Game/Campaigns And One Shots/Campaign 06 - The Waste/Session 18 - A Trial.md', t = await text(now); check('it has its new name and title', /title: "A Trial"/.test(t));
  check('its links follow', !JSON.parse(await all()).some(([p, x]) => x.includes('[[Session 18 - The Wrath of Brynn Part 1')) && (await text('Playing The Game/Statistics/Statistics.md')).includes('Session 18 - A Trial')); console.log('note  changed', (await changed()).map(p => p.split('/').pop()).join(', '));
  await undo(); await asBefore('and it can all be undone');

  // A new one, with something never met before
  await js(`app.commands.executeCommandById('worldkeep:new-session');1`); await wait(0.4); await js(`${page}.querySelector('.wb-title').focus()`); await type('Trial Night'); await js(`${page}.querySelector('input[placeholder^="Add a monster"]').focus()`); await type('frost gi'); await wait(0.2); await shot('new-session'); await enter();
  await type('Trial Beast'); await wait(0.2); await enter(); await js(`(()=>{const i=[...${page}.querySelectorAll('.wb-awards tbody tr')].pop().querySelectorAll('input[type=number]');i[1].value=450;i[1].oninput()})()`); await wait(0.2); await shot('new-session-filled'); await press('Save'); await saved(); console.log('note ', await js(`${foot}.textContent`));
  const beast = await text('Playing The Game/Bestiary/Stat Block - Trial Beast.md').catch(() => ''); check('a new monster gets its own note', /xp: 450/.test(beast) && /Challenge 2 \(450 XP\)/.test(beast)); check('the campaign lists the new session', JSON.parse(await all()).some(([p, x]) => p.includes('Campaigns And One Shots/') && x.includes('Trial Night')));
  // Another campaign
  await js(`${V}.choose('${old}');${V}.alter()`); await js(`(()=>{const c=${page}.querySelector('.wb-across select');c.value='Campaign 07 - The Mirror and the Echo';c.onchange()})()`); await wait(.3); check('in another campaign it takes the next number there', await js(`${page}.querySelector('.wb-across input[type=number]').value`) === '1'); await press('Save'); await saved(); check('and moves into its folder', !!await text('Playing The Game/Campaigns And One Shots/Campaign 07 - The Mirror and the Echo/Session 01 - The Wrath of Brynn Part 1.md').catch(() => '')); await undo(); check('and back', !!await text(old + '.md').catch(() => ''));
  // A name that is taken
  await js(`${V}.choose('${old}');${V}.alter()`); await js(`(()=>{const n=${page}.querySelector('.wb-across input[type=number]'),t=${page}.querySelector('.wb-title');n.value=17;n.oninput();t.value='Gorrathul and Tongo Garah';t.oninput()})()`); await press('Save'); await saved(); check('a name that is taken is refused: ' + await js(`${foot}.textContent`), await js(`!!${foot}.querySelector('.wb-bad')`)); await press('Discard changes');
  await js(`(async()=>{for(const f of app.vault.getMarkdownFiles())if(/Trial (Night|Beast)/.test(f.basename))await app.vault.delete(f)})()`); await wait(1.5); await js(`${V}.renew()`); await wait(0.5); console.log('note ', await js(`${foot}.textContent`));
  const left = await changed(); check('bringing everything up to date tidies after a session that was deleted ' + left, left.length === 0);
});
