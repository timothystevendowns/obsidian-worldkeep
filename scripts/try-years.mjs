// Calendars in a vault with nothing in it: one plain calendar, its first days, and then a second.
// npm run try:years <empty folder> <folder for the pictures>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault }) => {
  const card = `document.querySelector('.wb-card')`, W = `app.plugins.plugins['worldkeep'].world`;
  const put = (label, v) => js(`(()=>{const i=document.querySelector('.wb-card [aria-label=${JSON.stringify(label)}]');i.value=${JSON.stringify(String(v))};i.dispatchEvent(new Event('input'));return 1})()`), press = t => js(`(()=>{const b=[...document.querySelectorAll('.wb-card button')].find(b=>b.textContent===${JSON.stringify(t)});if(!b||b.disabled)return 0;b.click();return 1})()`);
  const open = async id => { await js(`app.commands.executeCommandById('worldkeep:${id}');1`); await until(`!!${card}`); await wait(.4); }, done = async t => { const ok = await press(t); await until(`!${card}`); await wait(1.2); return ok; };
  const days = () => js(`${W}.state().then(s=>({days:[...s.index.days.keys()],problem:s.problem}))`);
  await open('calendars'); await shot('one'); check('there is one plain calendar', await js(`document.querySelectorAll('.wb-months .wb-across').length`) === 12 && !await js(`!!document.querySelector('.wb-card .wb-switch')`));
  await put('Name of the calendar', 'Moonfolk'); await put('What a year is called', 'Winter'); await put('Name of month 1', 'Frostfall'); await put('Days in month 1', 40); await shot('one-changed'); check('it saves', await done('Save') === 1);
  await open('new-day'); check('no calendar is asked for', !await js(`!!document.querySelector('.wb-two')`)); await shot('new-day'); check('a first day', await done('Save') === 1);
  await open('new-day'); await js(`[...document.querySelectorAll('.wb-grid button')].find(b=>b.textContent==='40').click();1`); check('and a later one', await done('Save') === 1); console.log('note ', JSON.stringify(await days()));
  await js(`app.commands.executeCommandById('worldkeep:open-timeline');1`); await wait(2.5); await shot('line');
  await open('calendars'); await press('Add a later calendar'); await wait(.3); await put('Name of the calendar', 'Sunfolk'); await shot('two'); check('a second one', await done('Save') === 1);
  await open('new-day'); await shot('new-day-two'); check('now there is a choice', await js(`document.querySelectorAll('.wb-two button').length`) === 2); await press('Sunfolk'); await wait(.3); check('a day in it', await done('Save') === 1);
  const all = await days(); console.log('note ', JSON.stringify(all)); check('all three are days', all.days.length === 3); await wait(1.5); await shot('line-two'); console.log('note ', JSON.stringify(JSON.parse(readFileSync(join(vault, 'Worldkeep/Calendars.json'), 'utf8')).calendars.map(c => ({ ...c, months: c.months.length }))));
  await open('calendars'); await press('Take out Sunfolk'); await wait(.3); check('it can’t go while it has days', await press('Save') === 0 && /took out/.test(await js(`document.querySelector('.wb-card-bad').textContent`))); await press('Cancel');
});
