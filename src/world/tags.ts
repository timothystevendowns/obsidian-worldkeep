// The blocks that put a map or the calendars in any page, and which pages show a map of their own accord.
import { inners, innerOf, mapOf } from './atlas';
import { WEB } from './assets';
import { nameOf } from './globe';
import { Index, last, property } from './index';

export const MAP_TAG = 'world-map', LINE_TAG = 'world-calendar';
/** What a block names: the first line in it that says anything, as a name, a path or a link. */
export function asked(source: string): string {
  const l = source.split('\n').map(l => l.trim()).find(Boolean) ?? '';
  return l.replace(/^!?\[\[|\]\]$/g, '').split('|')[0]!.replace(/\.md$/, '').trim().normalize('NFC');
}
/** The map that goes by a name: `on` is the place it is of, or missing for the world's. Nothing if there is none. */
export function mapNamed(said: string, index: Index): { on?: string } | undefined {
  const { world } = index, q = said.toLowerCase(); if (!q || world && (said === world || q === last(world).toLowerCase())) return {};
  const all = inners(index), m = all.find(m => m.path === said) ?? all.find(m => m.name.toLowerCase() === q); return m && { on: m.path };
}
const blocks = (text: string, tag: string): string[] => [...text.matchAll(new RegExp('^(`{3,}|~{3,})' + tag + '[ \\t]*\\n([\\s\\S]*?)^\\1', 'gm'))].map(m => m[2]!);
const secret = (path: string, index: Index): boolean => property('publish', index.text(path))?.trim() === 'false';

/** Whether a place's page shows the place's map without being asked: it has one, and it isn't on the page already. */
export function shows(path: string, index: Index): boolean {
  const m = mapOf(path, index); if (!m && path !== index.world) return false; const text = index.text(path);
  if (/class="wb-globe"/.test(text) || blocks(text, MAP_TAG).some(b => { const to = mapNamed(asked(b), index); return to && (to.on ?? index.world) === path; })) return false;
  return !m || !blocks(text, 'wb-map').some(b => last(b.trim().split('\n')[0]!).normalize('NFC') === last(m.map));
}

/** Where the website finds each map and the calendars. `maps` goes by name and by path, in small letters, and `pages` are those that show one of their own accord. */
export interface Table { world?: string; line?: string; maps: Record<string, string>; pages: Record<string, string> }
/** The maps that the website needs, each with the file it is kept in. One that isn't to be published only comes if a page asks for it. */
export function kept(index: Index): Map<string, string> {
  const wanted = new Set<string>(); for (const p of index.all) if (index.text(p).includes(MAP_TAG) && !secret(p, index)) for (const b of blocks(index.text(p), MAP_TAG)) { const on = mapNamed(asked(b), index)?.on; if (on) wanted.add(on); }
  const all = inners(index).filter(m => wanted.has(m.path) || !secret(m.path, index)), out = new Map<string, string>(), used = new Set<string>();
  for (const m of all) { const name = nameOf(m.path); let n = name; for (let i = 2; used.has(n.toLowerCase()); i++) n = `${name} ${i}`; used.add(n.toLowerCase()); out.set(m.path, `${WEB}Image - Website - ${n}.svg`); }
  return out;
}
export function table(index: Index, files: Map<string, string>, world?: string, line?: string): Table {
  const maps: Record<string, string> = {}, pages: Record<string, string> = {};
  for (const [p, f] of files) { maps[p.toLowerCase()] = f; maps[last(p).toLowerCase()] ??= f; if (shows(p, index)) pages[p + '.md'] = f; }
  if (world) { const w = index.world, f = world + '.md'; maps[''] = f; if (w) { maps[w.toLowerCase()] = maps[last(w).toLowerCase()] = f; if (w !== world && shows(w, index)) pages[w + '.md'] = f; } }
  return { ...(world ? { world: world + '.md' } : {}), ...(line ? { line: line + '.md' } : {}), maps, pages };
}

/** A note's blocks with a place's new name in them. */
export function renamed(text: string, from: string, to: string): string {
  return text.replace(new RegExp('^((?:`{3,}|~{3,})' + MAP_TAG + '[ \\t]*\\n\\s*)([^\\n]+)', 'gm'), (all, head: string, line: string) => {
    const said = asked(line), now = said === from ? to : said.toLowerCase() === last(from).toLowerCase() ? last(to) : undefined;
    return now && now !== said ? head + (/^\s*\[\[/.test(line) ? `[[${now}]]` : now) : all;
  });
}
