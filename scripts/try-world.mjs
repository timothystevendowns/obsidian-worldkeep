// Changes what the world is like in a copy of a vault: its sea, its ice and its size. Also that a new pin reaches the website's page by itself.
// npm run try:world <copy of a vault> <folder for the pictures>
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, add, vault }) => {
  const E = `[...document.querySelectorAll('.worldkeep-view .worldkeep-live.is-globe')].pop()`, G = `${E}.globe`, S = `${E}.shadowRoot`, PAGE = 'Locations/All Nimria.md', FILE = join(vault, 'Worldkeep/World.json');
  const page = () => { const t = readFileSync(join(vault, PAGE), 'utf8'); return { t, still: t.match(/src="(data:[^"]*)"/)[1], d: JSON.parse(Buffer.from(t.match(/wb-globe-data"[^>]*>([^<]*)</)[1].replace(/\s/g, ''), 'base64')) }; };
  const pins = n => js(`app.vault.process(app.vault.getFileByPath('Worldkeep/Pins.json'),t=>t.replace('"pins": [','"pins": [\\n    {"name": "${n}", "at": [0.45, 0.3]},')).then(()=>1)`);
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`${E}?.globe?.state.shown.length>0`); await wait(3); await shot('before');

  // A new pin goes on the website's page without being asked.
  const was = page(); await pins('Trial Pin'); let tries = 0; while (tries++ < 40 && !page().d.pins.some(p => p.n === 'Trial Pin')) await wait(1); console.log('note  the page followed after', tries, 's'); await wait(1); const now = page();
  check('a new pin reaches the website’s page by itself', now.d.pins.some(p => p.n === 'Trial Pin') && !was.d.pins.some(p => p.n === 'Trial Pin'));
  check('the rest of that page is as it was', now.t.replace(/<div class="wb-globe">[\s\S]*?\n\n/, '') === was.t.replace(/<div class="wb-globe">[\s\S]*?\n\n/, '') && now.still === was.still);
  const at = statSync(join(vault, PAGE)).mtimeMs; await wait(4); check('and it is only written once', statSync(join(vault, PAGE)).mtimeMs === at);

  // The card.
  const open = async () => { await js(`app.commands.executeCommandById('worldkeep:world-settings');1`); await until(`!!document.querySelector('.wb-card .wb-map-small')||!!document.querySelector('.wb-card input[type=color]')`); await wait(.6); };
  const put = (label, v, how = 'input') => js(`(()=>{const i=document.querySelector('.wb-card [aria-label=${JSON.stringify(label)}]');i.value=${JSON.stringify(String(v))};i.dispatchEvent(new Event('${how}'));return 1})()`), tick = t => js(`(()=>{const l=[...document.querySelectorAll('.wb-card .wb-tick')].find(l=>l.textContent===${JSON.stringify(t)});l.querySelector('input').click();return 1})()`);
  const press = t => js(`(()=>{const b=[...document.querySelectorAll('.wb-card button')].find(b=>b.textContent===${JSON.stringify(t)});if(!b||b.disabled)return 0;b.click();return 1})()`), card = `document.querySelector('.wb-card')`;
  await open(); await shot('card'); check('nothing to save until something changes', await press('Save') === 0);
  await put('Size in kilometres', 3); check('a size that is no size is refused', await press('Save') === 0 && /number from/.test(await js(`${card}.textContent`)));
  await put('Size in kilometres', 20000); await add('Ocean colour', 'Ice at the poles'); await put('Colour of the ocean', '#7a2f5c'); await put('Ice at the poles', 25); await shot('card-changed');
  const age = () => js(`app.vault.getFiles().filter(f=>f.path.includes('/Globe Web/')).map(f=>f.stat.mtime).join()`), old = await age();
  check('it saves', await press('Save') === 1); await until(`!${card}`); await wait(4); await shot('sea');
  const file = () => JSON.parse(readFileSync(FILE, 'utf8')); check(`and is kept in the vault: ${JSON.stringify(file())}`, file().km === 20000 && file().ocean === '#7a2f5c' && file().ice === 25);
  check('no picture had to be made for that', await age() === old);
  await wait(3); const third = page(); check('the website follows that too', third.d.sea === '#7a2f5c' && third.d.cap === 25 && third.still !== was.still);

  check('the bar can undo it', await js(`(()=>{const b=[...document.querySelectorAll('.worldkeep-bar button')].find(b=>b.textContent==='Undo');b?.click();return !!b})()`)); await wait(3); check('and there is no file of it any more', !existsSync(FILE)); await shot('back');
});
