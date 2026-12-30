// Compares what the plugin reads from a vault with what the Mac app does: npx tsx scripts/compare.ts <vault> <the Mac's globe json> [<its timeline json>]
// The regions' shades and the layers need Obsidian itself, so scripts/try.mjs looks at those.
import { readFileSync } from 'node:fs';
import { load as globe } from '../src/world/globe';
import { read } from '../src/world/pins';
import { load as timeline } from '../src/world/timeline';
import { vaultAt } from './files';
import { differences } from './differences.mjs';

const [vault, one, two] = process.argv.slice(2) as [string, string, string?], from = performance.now(), index = vaultAt(vault), line = timeline(index), g = globe(index, read(readFileSync(`${vault}/Worldkeep/Pins.json`, 'utf8')), line, [], () => {});
console.log(`${index.all.length} notes read in ${Math.round(performance.now() - from)} ms`);
const clean = (x: any) => { for (const p of x.pins) delete p.t; delete x.layers; delete x.pictures; return x; };
let bad = differences(clean(JSON.parse(readFileSync(one, 'utf8'))), clean(JSON.parse(JSON.stringify(g))), 'globe');
if (two) bad += differences(JSON.parse(readFileSync(two, 'utf8')), JSON.parse(JSON.stringify(line.page)), 'timeline');
console.log(bad ? `${bad} differences` : `the same: ${g.pins.length} pins, ${g.events.length} events, ${g.happened.length} happenings, ${Object.keys(g.paths).length} travellers, ${line.page.days.length} days`);
process.exitCode = bad ? 1 : 0;
