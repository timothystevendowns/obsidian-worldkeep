// The stars, sun and night that World settings can add to a world, in a copy of a vault without any: on a globe, on a flat map, and taken away again.
// node --experimental-websocket scripts/try-sky.mjs <copy of a vault with a world> <folder for the pictures>
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
const v = process.argv[2]; if (v.includes('Mobile Documents')) throw new Error('Give a copy of a vault.'); rmSync(join(v, 'Worldkeep/Map Layers'), { recursive: true, force: true });
const W = join(v, 'Worldkeep/World.json'), set = JSON.parse(readFileSync(W, 'utf8')); writeFileSync(W, JSON.stringify({ ...set, shape: 'flat' }));
for (const f of existsSync(join(v, 'Places')) ? readdirSync(join(v, 'Places')) : []) if (f.endsWith('.md')) { const p = join(v, 'Places', f), t = readFileSync(p, 'utf8'); if (/^type: world$/m.test(t)) writeFileSync(p, t.replace(/^map shape: .*$/m, 'map shape: flat')); }
await trial(async ({ js, until, wait, shot, check, add, vault }) => {
  const V = `app.workspace.getLeavesOfType('worldkeep-globe')[0].view`, E = `${V}.live.el`, G = `${E}.globe`, card = `document.querySelector('.wb-card')`, has = n => existsSync(join(vault, 'Worldkeep/Map Layers', n + '.html')), J = JSON.stringify;
  const tick = t => js(`(()=>{const l=[...${card}.querySelectorAll('.wb-tick')].find(l=>l.textContent.startsWith(${J(t)}));if(!l)return 0;l.querySelector('input').click();return 1})()`), press = t => js(`(()=>{const b=[...${card}.querySelectorAll('button')].find(b=>b.textContent===${J(t)});if(b.disabled)return 0;b.click();return 1})()`);
  const open = async () => { await js(`${V}.editor.settings().then(()=>1)`); await until(`!!${card}`); await wait(.8); await add('Sky'); }, save = async () => { await press('Save'); await until(`!${card}`); await until(`!${V}.plugin.world.maker.busy&&!${V}.editor.busy`, 60); await wait(4); };
  const list = () => js(`(async()=>{const s=${E}.shadowRoot,b=s.querySelector('#layers');b.click();await sleep(300);const l=[...s.querySelectorAll('.cast.on .found button')].map(b=>b.textContent);b.click();return l})()`);
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`!!${G}&&!${V}.plugin.world.maker.busy`, 60); await wait(3);
  let l = await list(); check(`the layers of a flat world offer the night: ${l.join(', ')}`, l.some(t => /Add day and night/.test(t)));
  await open(); await shot('flat-card'); check('a flat world is told why it has no moon', /need a globe/.test(await js(`${card}.textContent`)) && !await tick('Sun')); await tick('Day and night'); await save(); await shot('flat-night'); check('it can have day and night', has('Day and Night') && !has('Moon') && (await list()).some(t => /Day and Night/.test(t)));
  await open(); await press('Globe'); await wait(.5); await add('Sky'); check('a globe can have stars and a sun, and moons aren’t ticked here', !await tick('Moon') && await tick('Stars') && await tick('Sun')); await shot('globe-card'); await save(); l = await list(); check(`and they are layers: ${l.join(', ')}`, ['Stars', 'Distant Sun', 'Day and Night'].every(n => has(n) && l.some(t => t.includes(n))) && !l.some(t => /Add stars|work/.test(t)) && l.some(t => /Add a moon/.test(t)));
  for (const [i, a] of [[0, 0], [1, 120], [2, 240]]) { await js(`${G}.go(${a},5,.75);1`); await wait(2.5); await shot('globe-' + i); }
  await open(); check('nothing is left to save after only looking', await js(`[...${card}.querySelectorAll('button')].find(b=>b.textContent==='Save').disabled`)); await tick('Stars'); await save(); check('one can be taken away', !has('Stars') && has('Distant Sun'));
  await js(`[...${V}.contentEl.querySelectorAll('.worldkeep-bar button')].find(b=>b.textContent==='Undo').click();1`); await until(`!!app.vault.getFileByPath('Worldkeep/Map Layers/Stars.html')`); check('and brought back', has('Stars'));
});
