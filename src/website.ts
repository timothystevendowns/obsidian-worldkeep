// Gets the vault ready for its Obsidian Publish site, and keeps the timeline on its page up to date.
import { App, Notice, Platform } from 'obsidian';
import blocks from 'text:./shared/statblock.css';
import dark from 'text:./shared/statblock-dark.css';
import lookScript from 'text:./site/look.js';
import tagScript from 'text:./site/tags.js';
import planScript from 'text:./plan/plan.js';
import globeScript from 'text:./shared/globe.js';
import timelineScript from 'text:./shared/timeline.js';
import type { State, World } from './world';
import { drawn, thereIn } from './world/charts';
import { Change, apply, current } from './world/edits';
import { WEB } from './world/assets';
import { nameOf, sources } from './world/globe';
import { innerOf, setupOf } from './world/atlas';
import { kept, table } from './world/tags';
import { Problem } from './world/index';
import { played, totals } from './world/sessions';
import { listPage } from './world/towns';
import { CALENDAR_FILE } from './world/calendar';
import { PINS } from './world/pins';
import { SETUP } from './world/setup';
import { alike, base64, globeOn, globePage, inMapFile, lineNote, mapFileOf, sameStill, siteScript, siteStyle, timelinePage, worldNote } from './world/website';

/** What Obsidian Publish shows as changed once this is done. */
export async function getReady(app: App, world: World): Promise<{ changed: string[]; undo: () => Promise<string> }> {
  const first = await world.state(); if (!first.line && first.on.timeline) throw new Problem(first.problem ?? 'The timeline can’t be read.');
  if (first.on.world) await world.maker.refresh(sources(first.setup));
  const state = await world.state(), { index, line, setup } = state, changes: Change[] = [];
  const add = async (path: string, make: (old: string) => string | undefined | Promise<string | undefined>) => { const before = await current(app, path), after = await make(before ?? ''); if (after != null && after !== before) changes.push({ path, before, after }); };
  if (line) await add(lineNote(index) + '.md', () => timelinePage(index, line.page, true));
  if (state.on.world) { const whole = await packable(state), still = await picture(app, whole), note = worldNote(index, setup); await add(note + '.md', old => globePage(note, old, whole, still)); }
  if (state.on.world) changes.push(...await maps(app, world, state));
  if (state.on.statistics) { const chart = drawn(index, totals(played(index)), thereIn(index), true)!; await add(chart.path + '.md', () => chart.text); }
  const list = state.on.places && listPage(index); if (list) changes.push(list.change);
  await add('publish.js', old => scripts(old, state)); await add('publish.css', old => siteStyle(old, blocks, dark));
  const real = changes.filter(c => c.before !== c.after);
  return { undo: await apply(app, real, 'The website’s pages are as they were.'), changed: real.map(c => c.path) };
}

const scripts = (old: string, { index, setup, on, line }: State): string => siteScript(old, timelineScript, globeScript, planScript, lookScript,
  `window.WorldkeepMaps=${JSON.stringify(table(index, on.world ? kept(index) : new Map(), on.world ? worldNote(index, setup) : undefined, line ? lineNote(index) : undefined))};\n${tagScript}`);
/** The files with the places' own maps that aren't as they should be. */
async function maps(app: App, world: World, { index, setup }: State): Promise<Change[]> {
  const out: Change[] = [], files = kept(index);
  for (const path of files.keys()) await world.maker.also(sources(setupOf(innerOf(path, index)!, setup), nameOf(path)));
  const state = await world.state();
  for (const [path, file] of files) {
    const whole = await packable(state, path), before = await current(app, file), had = before == null ? undefined : await inMapFile(before); if (had && alike(had.globe, whole)) continue;
    out.push({ path: file, before, after: await mapFileOf(whole, had?.still && sameStill(had.globe, whole) ? had.still : await picture(app, whole)) });
  }
  return out;
}
/** The globe as a page can hold it. A layer's picture has an address that only works in this window, so on the site it has to come along. */
async function packable(s: State, on?: string): Promise<any> { const whole = JSON.parse(JSON.stringify(await s.globe(on))); await carry(whole.layers); return whole; }
async function carry(v: any): Promise<void> {
  if (!v || typeof v !== 'object') return;
  for (const k of Object.keys(v)) {
    if (typeof v[k] !== 'string') await carry(v[k]);
    else if (v[k].startsWith('blob:')) { const b = await (await fetch(v[k])).blob(); v[k] = `data:${b.type};base64,${base64(new Uint8Array(await b.arrayBuffer()))}`; }
  }
}

/** A still picture of the world, for where scripts don't run. */
async function picture(app: App, world: any, size = 520): Promise<string> {
  const W = 2000, H = 1000, from = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })!, path: string | undefined = world.pictures[0], high = 180 - 2 * world.cap;
  from.imageSmoothingQuality = 'high'; from.fillStyle = 'rgb(62, 120, 180)'; from.fillRect(0, 0, W, H);
  if (path) { const f = app.vault.getFileByPath(path); if (!f) throw new Problem(`${path} is missing.`); const image = await createImageBitmap(new Blob([await app.vault.readBinary(f)])); from.drawImage(image, 0, 0, W, H); image.close(); }
  const all = from.getImageData(0, 0, W, H), map = all.data;
  // A sea with a colour of its own is told from the land by how blue it is, just as the globe does it.
  const sure = world.land && app.vault.getFileByPath(world.pictures[world.land]); let dry: Uint8ClampedArray | undefined;
  if (world.sea && sure) { const g = new OffscreenCanvas(W, H).getContext('2d')!, image = await createImageBitmap(new Blob([await app.vault.readBinary(sure)])); g.drawImage(image, 0, 0, W, H); image.close(); dry = g.getImageData(0, 0, W, H).data; }
  if (world.sea) { const c = [1, 3, 5].map(i => parseInt(world.sea.slice(i, i + 2), 16)); for (let i = 0; i < map.length; i += 4) { const t = Math.max(0, Math.min(1, ((map[i + 2]! - map[i + 1]!) / Math.max(map[i + 2]!, 13) - 0.04) / 0.1)), wet = t * t * (3 - 2 * t) * (dry ? 1 - Math.max(0, Math.min(1, (dry[i + 3]! / 255 - 0.6) / 0.38)) : 1), light = (map[i]! * 0.3 + map[i + 1]! * 0.59 + map[i + 2]! * 0.11) / 255 / 0.45; if (wet) for (let k = 0; k < 3; k++) map[i + k] = map[i + k]! * (1 - wet) + c[k]! * light * wet; } }
  const wide = world.flat ? 1000 : size, canvas = new OffscreenCanvas(wide, world.flat ? Math.max(1, Math.round(wide * high / 360)) : size), g = canvas.getContext('2d')!;
  if (world.flat) { from.putImageData(all, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(from.canvas, 0, 0, canvas.width, canvas.height); }
  else {
    const out = g.createImageData(size, size), r = size * 0.47, lon = -10 * Math.PI / 180, lat = 25 * Math.PI / 180, edge = Math.PI / 2 - world.cap * Math.PI / 180;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4, px = (x + 0.5 - size / 2) / r, py = (size / 2 - y - 0.5) / r, d = px * px + py * py; if (d >= 1) continue;
      const z = Math.sqrt(1 - d), sy = py * Math.cos(lat) + z * Math.sin(lat), sz = z * Math.cos(lat) - py * Math.sin(lat), la = Math.asin(Math.max(-1, Math.min(1, sy))), lo = Math.atan2(px, sz) + lon, u = lo / (2 * Math.PI) + 0.5, v = 0.5 - la / (2 * edge);
      const q = (Math.min(H - 1, Math.max(0, Math.floor(v * H))) * W + Math.floor((u - Math.floor(u)) * W) % W) * 4, ice = world.cap > 0 && Math.abs(la) > edge - 0.03 - 0.02 * Math.sin(lo * 5), shade = 0.65 + 0.35 * Math.min(1, z / 0.75);
      for (let c = 0; c < 3; c++) out.data[k + c] = (ice ? [240, 246, 250][c]! : map[q + c]!) * shade;
      // Clear around the edge, so it sits on whatever colour the page has.
      out.data[k + 3] = 255 * Math.min(1, (1 - Math.sqrt(d)) * r);
    }
    g.putImageData(out, 0, 0);
  }
  return `data:image/webp;base64,${base64(new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality: 0.8 })).arrayBuffer()))}`;
}

/** Keeps the pages of the timeline and the globe up to date, if the vault has them. What is typed waits until the vault has been quiet for a while, but a new pin or another look for the world goes on its page at once. */
export function follow(app: App, world: World): () => void {
  let timer = 0, soon = false, doing: Promise<void> = Promise.resolve(), last = ''; const quick = () => world.stamp(PINS) + world.stamp(SETUP) + world.stamp(CALENDAR_FILE); let was = quick();
  const line = async () => { const state = await world.state(), { index, line } = state; if (!line) return; const note = lineNote(index), before = index.text(note), after = await timelinePage(index, line.page, false); if (after == null || after === before) return; const js = await current(app, 'publish.js'); await apply(app, [{ path: note + '.md', before, after }, ...(js?.includes('// BEGIN WORLDKEEP GLOBE') ? [{ path: 'publish.js', before: js, after: scripts(js, state) }] : [])], ''); };
  const globe = async () => {
    const state = await world.state(); if (!state.on.world) return; const note = worldNote(state.index, state.setup), before = state.index.text(note), had = globeOn(before); if (!had) return;
    const whole = await packable(state), text = JSON.stringify(whole);
    // Another computer may see something a little otherwise. Each only writes what changed for itself, so the two never go on correcting each other.
    if (text === last || alike(had.globe, whole)) { last = text; return; }
    const still = had.still && sameStill(had.globe, whole) ? had.still : await picture(app, whole), js = await current(app, 'publish.js');
    // What draws it on the site goes along, as an older one may not know all that is in it.
    await apply(app, [{ path: note + '.md', before, after: globePage(note, before, whole, still) }, ...(js?.includes('// BEGIN WORLDKEEP GLOBE') ? [{ path: 'publish.js', before: js, after: scripts(js, state) }] : [])], ''); last = text;
  };
  // Once the website has been made ready with them, the maps of places and the list of them are kept up too.
  const inner = async () => {
    const js = await current(app, 'publish.js'); if (!js?.includes('// BEGIN WORLDKEEP TAGS')) return; const state = await world.state();
    await apply(app, [...(state.on.world ? await maps(app, world, state) : []), { path: 'publish.js', before: js, after: scripts(js, state) }], '');
  };
  // A website that was made ready by an older Worldkeep gets what this one adds, once it has started. Otherwise it would be published without it.
  const renew = async () => {
    const js = await current(app, 'publish.js'); if (!/\/\/ BEGIN WORLDKEEP (GLOBE|TIMELINE)/.test(js ?? '')) return; const state = await world.state(), css = await current(app, 'publish.css'), list: Change[] = [{ path: 'publish.js', before: js, after: scripts(js!, state) }, { path: 'publish.css', before: css, after: siteStyle(css ?? '', blocks, dark) }];
    if (list.every(c => c.before === c.after)) return; const real = [...(state.on.world ? await maps(app, world, state) : []), ...list].filter(c => c.before !== c.after); await apply(app, real, '');
    new Notice(ready(app, `Worldkeep has brought the website’s files up to date. Tick publish.js and everything in ${folder()} when you publish, or the maps won’t show.`, () => {}), 0);
  };
  const start = Platform.isMobile ? 0 : window.setTimeout(() => { doing = doing.then(renew).catch(e => console.warn('Worldkeep: the website’s files wait for the next start.', e)); }, 8000);
  const go = () => { soon = false; doing = doing.then(async () => { for (const [name, what] of [['timeline', line], ['globe', globe], ['maps', inner]] as const) try { await what(); } catch (e) { console.warn(`Worldkeep: the page of the ${name} waits for the next change.`, e); } }); };
  const stop = world.listen(() => { const now = quick(); soon ||= now !== was; was = now; window.clearTimeout(timer); timer = window.setTimeout(go, soon ? 1500 : 30_000); });
  return () => { window.clearTimeout(timer); window.clearTimeout(start); stop(); };
}

const folder = (): string => WEB.slice(0, -1);
/** Words with a button that opens the list of what can be published. */
const ready = (app: App, text: string, hide: () => void, more?: (row: HTMLElement) => void): DocumentFragment => createFragment(f => {
  f.createDiv({ text }); const row = f.createDiv({ cls: 'wb-notice-row' }), commands = (app as any).commands;
  if (commands.commands['publish:view-changes']) row.createEl('button', { text: 'Publish…', cls: 'mod-cta' }).onclick = () => { hide(); commands.executeCommandById('publish:view-changes'); };
  more?.(row);
});
/** Does it, and says what there is to publish. */
let busy = false;
export async function website(app: App, world: World): Promise<void> {
  if (busy) return; busy = true;
  const wait = new Notice('Getting the website ready…', 0);
  try {
    const { changed, undo } = await getReady(app, world);
    const note: Notice = new Notice(ready(app, changed.length ? `Ready. These changed: ${changed.map(p => p.replace(/^.*\/|\.md$/g, '')).join(', ')}. Publish them, along with anything new in ${folder()}, to put them on the website.` : `The website’s pages are up to date already. The maps only show once publish.js and everything in ${folder()} are published too.`, () => note.hide(),
      row => { if (changed.length) row.createEl('button', { text: 'Undo' }).onclick = () => { note.hide(); undo().then(t => new Notice(t), e => new Notice(e.message)); }; }), 0);
  } catch (e) { console.error('Worldkeep', e); new Notice(e instanceof Error ? e.message : String(e), 10_000); }
  finally { wait.hide(); busy = false; }
}
