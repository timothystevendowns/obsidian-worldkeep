// Changes the calendars of a copy of a vault from its timeline, and puts them back.
// npm run try:calendars <copy of a vault> <folder for the pictures>
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault }) => {
  const card = `document.querySelector('.wb-card')`, FILE = join(vault, 'Worldkeep/Calendars.json'), W = `app.plugins.plugins['worldkeep'].world`;
  const put = (label, v) => js(`(()=>{const i=document.querySelector('.wb-card [aria-label=${JSON.stringify(label)}]');i.value=${JSON.stringify(String(v))};i.dispatchEvent(new Event('input'));return 1})()`), press = t => js(`(()=>{const b=[...document.querySelectorAll('.wb-card button')].find(b=>b.textContent===${JSON.stringify(t)});if(!b||b.disabled)return 0;b.click();return 1})()`), bad = () => js(`document.querySelector('.wb-card-bad').textContent`);
  const open = async () => { await js(`app.commands.executeCommandById('worldkeep:calendars');1`); await until(`!!${card}`); await wait(.4); }, shut = async () => { await press('Cancel'); await until(`!${card}`); };
  const undo = async () => { await js(`[...document.querySelectorAll('.notice button')].filter(b=>b.textContent==='Undo').pop().click();1`); await wait(3); };
  const notes = () => js(`Promise.all(app.vault.getMarkdownFiles().filter(f=>f.path!=='Locations/All Nimria.md'&&f.path!=='Time Line/Time Line.md').map(async f=>[f.path,await app.vault.read(f)])).then(l=>{const s=JSON.stringify(l.sort((a,b)=>a[0]<b[0]?-1:1));let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return h})`);
  const line = () => js(`${W}.state().then(s=>({days:s.line?.page.days.length,last:s.line?.page.days.at(-1).s,names:s.line?.page.calendars.map(c=>c.n),problem:s.problem}))`);
  await js(`app.commands.executeCommandById('worldkeep:open-timeline');1`); await until(`!!document.querySelector('.worldkeep-live.is-timeline')?.shadowRoot`); await wait(1.5); await shot('timeline');
  const first = await notes(), was = await line();
  check('its button is over the timeline', await js(`[...app.workspace.getLeavesOfType('worldkeep-timeline')[0].view.containerEl.querySelectorAll('.view-action')].some(b=>b.ariaLabel==='Calendar settings')`));
  await open(); await shot('card'); check('nothing to save until something changes', await press('Save') === 0);
  await put('Days in month 1', 5); check(`a day can't be lost: ${await bad()}`, /shorter month/.test(await bad()) && await press('Save') === 0); await shut();
  await open(); await press('Pre-Serahic'); await wait(.2); await shot('card-first'); await press('Serahic'); await put('Name of the calendar', 'Years of Darth'); await put('Days in month 12', 35); await press('Save'); await until(`!${card}`, 60); await wait(2.5);
  const now = await line(); check(`all days are still there: ${JSON.stringify(now)}`, now.days === was.days && now.names[1] === 'Years of Darth' && now.last === was.last + 5 * Math.floor((was.last - 6010 * 360 - 270) / 360)); check('the file is there', existsSync(FILE) && JSON.parse(readFileSync(FILE, 'utf8')).calendars[1].months[11].days === 35);
  check('and the notes say the new name', await js(`(async()=>{let n=0;for(const f of app.vault.getMarkdownFiles())if(!f.path.startsWith('Admin/')&&/^calendar: Serahic$/m.test(await app.vault.read(f)))n++;return n})()`) === 0); await shot('changed');
  await js(`app.commands.executeCommandById('worldkeep:new-day');1`); await until(`!!${card}`); await wait(.4); await shot('picker'); check('the choice of calendars uses their names', /Years of Darth/.test(await js(`document.querySelector('.wb-two').textContent`))); await shut();
  await undo(); for (let i = 0; i < 40 && (await notes() !== first || JSON.stringify(await line()) !== JSON.stringify(was)); i++) await wait(.5); check('it can all be undone', await notes() === first && !existsSync(FILE)); check('and the line is as it was', JSON.stringify(await line()) === JSON.stringify(was));
});
