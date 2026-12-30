// Copies the globe, the timeline, their font and the look of the charts and stat blocks, the tokens' rings and what shops sell from the Mac app, which is where they are changed.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const from = process.env.WORLD_BUILDER ?? join(homedir(), 'Developer/WorldBuilder');
mkdirSync('src/shared', { recursive: true });
for (const f of ['globe.js', 'timeline.js', 'statblock.css', 'statblock-dark.css', 'ring-small.png', 'ring-medium.png', 'ring-large.png', 'magic.json', 'mundane.json']) copyFileSync(join(from, 'Sources/WorldBuilder/Resources', f), join('src/shared', f));
// The Mac app still has its old name.
for (const f of ['globe.js', 'timeline.js', 'statblock.css', 'statblock-dark.css']) writeFileSync(join('src/shared', f), readFileSync(join('src/shared', f), 'utf8').replaceAll('WorldBuilder', 'Worldkeep').replaceAll('World Builder', 'Worldkeep').replaceAll('world-builder', 'worldkeep'));
console.log('Copied from', from);
