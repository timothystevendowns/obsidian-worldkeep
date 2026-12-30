// What the timeline and globe are drawn from, as a file, to compare two states of a vault: npx tsx scripts/dump.ts <vault> <out.json>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { load as globe } from '../src/world/globe';
import { choices } from '../src/world/entry';
import { read } from '../src/world/pins';
import { load as timeline } from '../src/world/timeline';
import { vaultAt } from './files';
const [vault, out] = process.argv.slice(2) as [string, string], index = vaultAt(vault), line = timeline(index), pins = `${vault}/Worldkeep/Pins.json`;
const bare = JSON.parse(JSON.stringify({ page: line.page, moves: line.moves, happened: line.happened, began: [...line.began], ceased: [...line.ceased], globe: globe(index, existsSync(pins) ? read(readFileSync(pins, 'utf8')) : [], line, [], () => {}), choices: choices(index).map(c => [c.name, c.detail]) }));
writeFileSync(out, JSON.stringify(bare, null, 1)); console.log(index.days.size, 'days,', line.page.days.length, 'on the line');
