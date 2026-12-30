// A vault that was used as World Builder is carried over when Obsidian starts with Worldkeep in it.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault }) => {
  const at = p => join(vault, p), read = p => readFileSync(at(p), 'utf8'), count = d => existsSync(at(d)) ? readdirSync(at(d), { recursive: true }).filter(f => !/(^|\/)\./.test(f)).length : 0;
  const globe = `(async()=>{const s=await app.plugins.plugins.worldkeep.world.state(),g=await s.globe();return JSON.stringify([s.setup.map,g.pictures,g.layers.map(l=>[l.n,l.l.length]),g.pins.length])})()`;
  check('it is carried over while Obsidian runs', count('Worldkeep') > 0 && !existsSync(at('World Builder'))); const n = count('Worldkeep'), before = await js(globe); console.log('note ', n, before.slice(0, 300));
  // Back to how it was, with a tab open, and then Obsidian starts again.
  const kept = JSON.parse(read('.obsidian/plugins/worldkeep/data.json')), back = t => t.replaceAll('"Worldkeep/', '"World Builder/');
  await js(`app.plugins.disablePlugin('worldkeep')`); await wait(1);
  for (const f of readdirSync(at('Worldkeep'))) if (f.endsWith('.json')) writeFileSync(at('Worldkeep/' + f), back(read('Worldkeep/' + f))); renameSync(at('Worldkeep'), at('World Builder'));
  for (const f of ['publish.js', 'publish.css']) if (existsSync(at(f))) writeFileSync(at(f), read(f).replace(/(BEGIN|END) WORLDKEEP_/g, '$1 WORLD_BUILDER_').replace(/(BEGIN|END) WORLDKEEP /g, '$1 WORLD BUILDER '));
  for (const f of readdirSync(vault, { recursive: true })) if (f.endsWith('.md') && read(f).includes('Worldkeep/Maps/')) writeFileSync(at(f), read(f).replaceAll('Worldkeep/Maps/', 'World Builder/Maps/'));
  rmSync(at('.obsidian/plugins/worldkeep/data.json')); mkdirSync(at('.obsidian/plugins/world-builder'), { recursive: true }); writeFileSync(at('.obsidian/plugins/world-builder/data.json'), back(JSON.stringify({ ...kept, ribbon: ['Open the world'], on: { lore: false } }))); await wait(2);
  await js(`(async()=>{const l=app.workspace.getLeaf(true);await l.setViewState({type:'world-builder-globe',state:{}});await app.workspace.saveLayout();window.__old=1;return 1})()`); await wait(1); check('an old tab is open', /"world-builder-globe"/.test(read('.obsidian/workspace.json')));
  await js(`setTimeout(()=>location.reload(),50);1`); await wait(2); await until(`!window.__old&&!!window.app?.workspace?.layoutReady&&!!app.plugins.plugins.worldkeep`, 40); await wait(3);
  check(`the folder is renamed with all in it: ${count('Worldkeep')}`, count('Worldkeep') === n && !existsSync(at('World Builder'))); const after = await js(globe); check('the world is the same', after === before); if (after !== before) console.log('note ', after.slice(0, 300));
  const d = JSON.parse(read('.obsidian/plugins/worldkeep/data.json')); check('what was remembered came along', d.on?.lore === false && Object.keys(d.pictures).length === Object.keys(kept.pictures).length && !JSON.stringify(d).includes('World Builder/'));
  check('the old tab is Worldkeep’s now', await js(`app.workspace.getLeavesOfType('worldkeep-globe').length>0&&!app.workspace.getLeavesOfType('world-builder-globe').length`)); await wait(9);
  const old = readdirSync(vault, { recursive: true }).filter(f => /\.(md|json|js|css)$/.test(f) && !/^\.obsidian\/plugins|^\.trash/.test(f) && /World Builder\/|BEGIN WORLD.BUILDER/.test(readFileSync(at(f), 'utf8'))); console.log('note  still naming the old folder:', old.join(', ')); check('no note still names it', !old.some(f => f.endsWith('.md'))); await shot('carried');
});
