// The parts of the vault that make its Obsidian Publish site show the globe, the timeline and the charts.
// Only Worldkeep's own parts of publish.js and publish.css are touched, and colours and letters are left to the site's own style.
import { root } from './atlas';
import { address } from './charts';
import type { Globe } from './globe';
import { Index, Problem, escape } from './index';
import type { Setup } from './setup';
import type { Page } from './timeline';

/** The note that the timeline goes on: the one that has it, or a new one. */
export const lineNote = (index: Index): string => index.holding(LINE) ?? 'Timeline';
/** The note that the globe goes on: the one that has it, or else the world's own. */
export const worldNote = (index: Index, setup: Setup): string => index.holding(GLOBE) ?? index.world ?? root(index) + (setup.name.replace(/[/\\:*?"<>|#^[\]]/g, ' ').trim() || 'The World');
const LINE = '<div class="wb-timeline">', GLOBE = '<div class="wb-globe">';

/** Swaps the block that starts a certain way for a new one, up to the next blank line. */
function swapped(text: string, start: string, block: string): string | undefined {
  const from = text.indexOf(start); if (from < 0) return undefined;
  const to = text.indexOf('\n\n', from); return text.slice(0, from) + block + (to < 0 ? '\n' : text.slice(to));
}
/** The block's data as it is packed, without its line breaks. */
export function packed(text: string, kind: 'timeline' | 'globe'): string | undefined { return text.match(new RegExp(`<div class="wb-${kind}-data"[^>]*>([\\sA-Za-z0-9+/=]*)</div>`))?.[1]!.replace(/\s+/g, ''); }

export function base64(bytes: Uint8Array): string { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }
async function through(bytes: Uint8Array, by: { readable: ReadableStream; writable: WritableStream }): Promise<Uint8Array> { return new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(by)).arrayBuffer()); }
const wrapped = (s: string): string => s.match(/.{1,2000}/g)?.join('\n') ?? '';
/** The same for the same things, whatever order they were put in. */
const steady = (v: unknown): string => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x);

/** The Time Line page with the timeline as it is now. Nothing if the page has none, unless `adding`, or if it is right already. */
export async function timelinePage(index: Index, line: Page, adding: boolean): Promise<string | undefined> {
  const note = lineNote(index), old = index.text(note); if (!old.includes(LINE) && !adding) return undefined;
  const block = await timelineBlock(line, note), had = packed(old, 'timeline');
  // Two computers may pack the same thing differently, so what is inside is compared.
  if (had && old.includes(block.split('\n<div class="wb-timeline-data"')[0]!)) try { if (steady(JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(had), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))))) === steady(JSON.parse(JSON.stringify(line)))) return undefined; } catch { /* can't be read, so it is written again */ }
  const now = swapped(old, LINE, block); if (now != null) return now;
  const m = old.match(/^#+ .*$\n*/m); return m ? old.slice(0, m.index) + m[0].trim() + `\n\n${block}\n\n` + old.slice(m.index! + m[0].length) : (old ? old.replace(/\n*$/, '\n\n') : '') + block + '\n';
}
/** The timeline packed small, with a plain drawing of it for where scripts don't run. A blank line would end the HTML. */
async function timelineBlock(t: Page, note: string): Promise<string> {
  const at = (s: number) => `${(s / t.end * 100).toFixed(1)}%`, spots = [...new Set(t.days.map(d => at(d.s)))];
  const dots = spots.map(x => `<span style="position:absolute;left:${x};top:-4px;width:9px;height:9px;margin-left:-4px;border-radius:50%;background:var(--interactive-accent)"></span>`).join('');
  const eras = t.eras.map((e, i) => `<span style="position:absolute;left:${at(e.a)};width:${at(e.b - e.a)};top:0;bottom:0;background:var(--background-modifier-border${i % 2 ? '' : '-hover'})" title="${escape(e.name)}"></span>`).join('');
  return [LINE,
    '<div style="padding:26px 16px 14px;border:1px solid var(--background-modifier-border);border-radius:8px">',
    `<div style="position:relative;height:1px;background:var(--text-faint)">${dots}</div>`,
    `<div style="position:relative;height:18px;margin-top:16px">${eras}</div>`,
    `<p style="margin:12px 0 0">${t.days.length} days of history, drawn to scale. <a href="${address(note)}">Explore the timeline on the website</a></p>`,
    '</div>', '<div class="wb-timeline-data" style="display:none">', wrapped(base64(await through(new TextEncoder().encode(JSON.stringify(t)), new CompressionStream('deflate-raw')))), '</div>', '</div>'].join('\n');
}

/** What the globe on a page is drawn from, if the page has one that can be read, and the picture that stands in for it. */
export function globeOn(page: string): { globe: any; still?: string } | undefined {
  const had = packed(page, 'globe'); if (!had) return undefined;
  try { return { globe: JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(had), c => c.charCodeAt(0)))), still: page.slice(page.indexOf(GLOBE)).match(/<img [^>]*src="(data:[^"]*)"/)?.[1] }; } catch { return undefined; }
}
/** Whether two globes would be drawn alike. A region's shade is measured off a picture, which two computers may do a little differently, so it doesn't count. */
export function alike(a: any, b: any): boolean {
  const bare = (g: any) => steady({ ...g, pins: g.pins?.map(({ t, ...p }: any) => p) }); return bare(a) === bare(b);
}
/** Whether the picture that stands in for one would do for the other. */
export const sameStill = (a: any, b: any): boolean => (['cap', 'flat', 'sea'] as const).every(k => a[k] === b[k]) && a.pictures?.[0] === b.pictures?.[0] && a.pictures?.[a.land] === b.pictures?.[b.land];

/** The page about the world with the globe at its top, or the one there brought up to date. `still` is a picture for where scripts don't run. */
export function globePage(note: string, old: string, globe: Globe, still: string): string {
  const name = escape(globe.name ?? 'The world'), block = [GLOBE,
    `<div style="text-align:center;padding:10px 0"><img alt="${name} as a ${globe.flat ? 'map' : 'globe'}" width="520" style="border-radius:8px;max-width:100%" src="${still}">`,
    `<p style="margin:4px 0 0"><a href="${address(note)}">${globe.flat ? 'Explore the map' : 'Turn the globe'} on the website</a></p></div>`,
    '<div class="wb-globe-data" style="display:none">', wrapped(base64(new TextEncoder().encode(JSON.stringify(globe)))), '</div>', '</div>'].join('\n');
  const now = swapped(old, GLOBE, block); if (now != null) return now;
  const m = old.match(/^---\n[\s\S]*?\n---\n*/); return m ? m[0].trim() + `\n\n${block}\n\n` + old.slice(m[0].length) : `${block}\n\n${old}`;
}

/** A map of a place as a file for the site: a picture of it, with what it is drawn from inside. */
export async function mapFileOf(globe: any, still: string): Promise<string> {
  const w = globe.flat ? 1000 : 520, h = globe.flat ? Math.max(1, Math.round(1000 * (180 - 2 * globe.cap) / 360)) : 520;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n<image width="${w}" height="${h}" href="${still}"/>\n<metadata>${wrapped(base64(await through(new TextEncoder().encode(JSON.stringify(globe)), new CompressionStream('deflate-raw'))))}</metadata>\n</svg>\n`;
}
/** What is in such a file, if it can be read. */
export async function inMapFile(text: string): Promise<{ globe: any; still?: string } | undefined> {
  const m = text.match(/<metadata>([^<]*)</); if (!m) return undefined;
  try { return { globe: JSON.parse(new TextDecoder().decode(await through(Uint8Array.from(atob(m[1]!.replace(/\s+/g, '')), c => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))), still: text.match(/<image [^>]*href="(data:[^"]*)"/)?.[1] }; } catch { return undefined; }
}

/** What runs or styles the site, with one marked part of it swapped or added. */
export function installed(old: string, first: string, end: string, part: string): string {
  const a = old.indexOf(first), b = a < 0 ? -1 : old.indexOf(end, a), block = `${first}\n${part.trim()}\n${end}`;
  if (a >= 0 && b < 0) throw new Problem(`The end of Worldkeep's part is missing in the site's file: ${end}`);
  return a >= 0 ? old.slice(0, a) + block + old.slice(b + end.length) : (old ? old.replace(/\n*$/, '\n\n') : '') + block + '\n';
}
export const siteScript = (old: string, timeline: string, globe: string, maps: string, look: string, tags: string): string =>
  ([['TIMELINE', timeline], ['GLOBE', globe], ['MAPS', maps], ['LOOK', look], ['TAGS', tags]] as const).reduce((s, [n, part]) => installed(s, `// BEGIN WORLDKEEP ${n}`, `// END WORLDKEEP ${n}`, part), old);
/** Fonts from the web only count at the very top of a style sheet, so that line goes there. */
export function siteStyle(old: string, blocks: string, dark: string): string {
  const line = blocks.match(/^@import url\([^)]*\);/m)?.[0], rules = blocks.replace(/^@import url\([^)]*\);\n*/m, '');
  return installed(line && !old.includes(line) ? `${line}\n${old}` : old, '/* BEGIN WORLDKEEP_STAT_BLOCKS */', '/* END WORLDKEEP_STAT_BLOCKS */', `${rules.trim()}\n\n${dark.trim()}`);
}
