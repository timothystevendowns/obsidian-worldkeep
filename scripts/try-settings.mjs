// Looks for Worldkeep in the search of Obsidian's settings, and at the page that an Obsidian from before 1.13 shows.
// npm run try:settings <empty folder with .obsidian in it> <folder for the pictures>
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, check }) => {
  await until(`!!app.plugins.plugins.worldkeep`, 30); await js(`app.setting.open();app.setting.openTabById('worldkeep');1`); await until(`!!app.setting.activeTab?.containerEl.querySelector('.wb-ways')`, 20);
  const d = `app.setting.activeTab.containerEl.ownerDocument`; await js(`window.trialDoc=${d};app.setting.openTabById('appearance');1`); await wait(.8); check('its words aren’t there before', !/Graphs of your sessions|Connect to AI/.test(await js(`trialDoc.body.innerText`)));
  const find = async word => { await js(`(()=>{const i=[...trialDoc.querySelectorAll('input')].find(i=>/^search settings/i.test(i.placeholder));i.focus();i.value=${JSON.stringify(word)};i.dispatchEvent(new (i.win.Event)('input',{bubbles:true}));return 1})()`); await wait(1.2); return js(`trialDoc.body.innerText`); };
  for (const [word, says] of [['Graphs of your', 'Statistics'], ['ChatGPT', 'Connect to AI'], ['Faction settings', 'Factions']]) { const t = await find(word); check(`“${word}” finds ${says}`, t.includes(says) && !/no results/i.test(t)); if (word === 'ChatGPT') console.log('note ', JSON.stringify(t.slice(0, 500))); }
  const old = await js(`(()=>{const t=app.setting.pluginTabs.find(t=>t.id==='worldkeep');t.containerEl.empty();t.display();return ['.setting-item','.wb-ways button','.checkbox-container'].map(q=>t.containerEl.querySelectorAll(q).length).join()})()`); check(`an older Obsidian gets the same page: ${old}`, old === '13,3,10');
});
