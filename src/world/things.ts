// Items and lore: what each one's note says, and changing it. Only what changes is written.
import { tokensOf, withTokens } from './beasts';
import { WorldDate } from './calendar';
import type { Change } from './edits';
import { written } from './entry';
import { homeOf, most } from './homes';
import * as Movement from './movement';
import { linkTo, setting } from './place';
import { Index, TOP, body, last, links, property } from './index';
import { SECOND, isWords, label, words } from './characters';
import { NoteDoc, fileName, quote, unquote } from './note';

/** `label` is what a note's type says, and `folder` where new ones go. */
export const SORTS = {
  items: { name: 'Items', one: 'item', many: 'items', label: 'item', folder: 'Items', picture: 'Item' },
  factions: { name: 'Factions', one: 'faction', many: 'factions', label: 'faction', folder: 'Factions', picture: 'Faction' },
  lore: { name: 'Lore', one: 'lore note', many: 'lore notes', label: 'lore', folder: 'Lore', picture: 'Lore' },
} as const;
export type Sort = keyof typeof SORTS;
/** What a thing belongs to, by the properties that say so. The first is the one that is written. */
export const BELONGS = { owners: ['owners', 'owner', 'carried by'], places: ['places', 'place', 'locations', 'location'], campaigns: ['campaigns', 'campaign'], factions: ['factions', 'faction'] } as const;
export type Belongs = keyof typeof BELONGS;

/** `text` is all of the note but its properties and its picture. Lists hold links without their brackets, or plain words after a "\n". */
export interface Thing extends Record<Belongs, string[]> { path: string; name: string; kind: string; aliases: string[]; picture?: string; text: string; /** Only an item has these, for the map. */ tokens: string[]; colour?: string; second?: string; /** The faction a faction is part of. */ within?: string; /** The first and last days of a faction, by their numbers. */ start?: number; end?: number }
export const nothing = (): Thing => ({ path: '', name: '', kind: '', aliases: [], text: '', tokens: [], owners: [], places: [], campaigns: [], factions: [] });

const PICTURE = /^[ \t]*!\[\[([^\]|#\n]+\.(?:png|jpe?g|webp|gif))(?:\|[^\]\n]*)?\]\][ \t]*$/im;
/** The first picture that has a line to itself, and what is written before and after it. */
export function parts(body: string): { before: string; line: string; picture?: string; text: string } {
  const m = body.match(PICTURE), at = m?.index ?? 0, before = m ? body.slice(0, at).trim() : ''; return { before, line: m?.[0] ?? '', picture: m?.[1]!.trim(), text: [before, body.slice(at + (m?.[0].length ?? 0)).trim()].filter(Boolean).join('\n\n') };
}
function values(doc: NoteDoc, keys: readonly string[]): string[] {
  const out: string[] = []; for (const k of keys) { const v = doc.value(k); if (v == null) continue; for (const x of v.startsWith('[[') ? [v] : [...doc.list(k), ...(v && !v.startsWith('[') ? [v] : [])]) { const l = links(x); for (const y of l.length ? l : [words(unquote(x))]) if (!out.some(o => label(o).toLowerCase() === label(y).toLowerCase())) out.push(y); } } return out;
}
const dayIn = (key: string, text: string, index: Index): number | undefined => { const v = property(key, text); return v ? index.dayOf(links(v)[0] ?? v.replace(/["']/g, '')) : undefined; };
const under = (text: string): string => text.replace(TOP, '').replace(/^\n/, '');
export function thing(path: string, index: Index): Thing {
  const t = index.text(path), doc = new NoteDoc(t), item = index.isItem(path), { picture, text } = parts(under(item ? withTokens(t, []) : t)), hue = (k: string) => { const m = item && property(k, t)?.match(/#?([0-9a-f]{6})/i); return m ? '#' + m[1]!.toLowerCase() : undefined; };
  return { path, name: last(path), kind: unquote(doc.value('kind') ?? ''), aliases: doc.list('aliases').map(unquote), picture, text, tokens: item ? tokensOf(t) : [], colour: hue('colour') ?? hue('color'), second: hue(SECOND), owners: values(doc, BELONGS.owners), places: values(doc, BELONGS.places), campaigns: values(doc, BELONGS.campaigns), factions: index.isFaction(path) ? [] : values(doc, BELONGS.factions), ...(index.isFaction(path) ? { within: index.around(path).at(-1), start: dayIn('start', t, index), end: dayIn('end', t, index) } : {}) };
}
export const things = (sort: Sort, index: Index): Thing[] => index.labelled(sort).map(p => thing(p, index));

/** The note with what changed. `text` is empty for a new one. */
export function rewritten(sort: Sort, text: string, was: Thing, now: Thing, index?: Index): string {
  let t = was.path ? text : setting('type', SORTS[sort].label, text); const kind = now.kind.trim(), differ = (k: Belongs | 'aliases') => JSON.stringify(was[k]) !== JSON.stringify(now[k]);
  if (kind !== was.kind) t = setting('kind', /^[\p{L}\p{N}][\p{L}\p{N} '’-]*$/u.test(kind) ? kind : kind && quote(kind), t);
  for (const k of ['start', 'end'] as const) if (index && now[k] !== was[k]) t = setting(k, now[k] == null ? '' : `"[[${linkTo(WorldDate.of(now[k]!), index)}]]"`, t).replace(now[k] == null ? new RegExp(`(\\n)${k}:[ \\t]*\\n`) : /$^/, '$1');
  if (differ('owners') || differ('factions') || differ('places') || differ('campaigns') || differ('aliases')) {
    const doc = new NoteDoc(t); if (differ('aliases')) doc.setList('aliases', now.aliases);
    for (const k of Object.keys(BELONGS) as Belongs[]) if (differ(k)) { for (const other of BELONGS[k].slice(1)) if (doc.value(other) != null) { doc.setList(other, []); doc.front = doc.front.filter(f => f.key !== other); } doc.setList(BELONGS[k][0], now[k].map(v => isWords(v) ? v.slice(1) : `[[${v}]]`)); if (!now[k].length) doc.front = doc.front.filter(f => f.key !== BELONGS[k][0]); }
    t = doc.front.length ? `---\n${doc.front.map(f => f.line).join('\n')}\n---\n${under(t)}` : under(t);
  }
  if (now.colour !== was.colour) t = setting(property('colour', t) == null && property('color', t) != null ? 'color' : 'colour', now.colour ? `"${now.colour}"` : '', t);
  if (now.second !== was.second) t = setting(SECOND, now.second ? `"${now.second}"` : '', t);
  const tokens = (x: string): string => sort === 'items' ? withTokens(x, now.tokens) : x; if (now.text.trim() === was.text && now.picture === was.picture) return tokens(t);
  if (sort === 'items') t = withTokens(t, []); const top = t.match(TOP)?.[0]; return tokens((top ? top + '\n' : '') + retold(under(t), was, now));
}
/** What a note says, with its picture, once either changed. */
export function retold(old: string, was: { picture?: string }, now: { picture?: string; text: string }): string {
  const words = now.text.trim(), p = parts(old), line = !now.picture ? '' : now.picture === was.picture ? p.line : was.picture ? p.line.replace(was.picture, () => now.picture!) : `![[${now.picture}]]`;
  // The picture stays after what stood before it, if that is still there.
  const kept = p.before && (words === p.before || words.startsWith(p.before + '\n')) ? p.before : '', rest = words.slice(kept.length).trim();
  return [kept, [line, rest].filter(Boolean).join('\n')].filter(Boolean).join('\n\n') + '\n';
}

/** Where new notes and pictures go: with most of the others. */
export const home = (sort: Sort, index: Index): string => homeOf(sort, () => most(index.labelled(sort), SORTS[sort].folder + '/'));
export function pictureHome(all: { picture?: string }[], index: Index): string { return most(all.flatMap(t => { const f = t.picture && index.pictures.get(last(t.picture).normalize('NFC').toLowerCase()); return f ? [f] : []; }), 'Worldkeep/Pictures/').replace(/\/$/, ''); }
export function pictureName(what: string, name: string, ending: string, files: string[]): string {
  const old = files.some(f => last(f).startsWith(`Image - ${what} - `)), base = `${old ? 'Image - ' : ''}${what} - ${fileName(name) || 'New'}`, taken = new Set(files.map(f => last(f).toLowerCase()));
  let n = `${base}.${ending}`; for (let i = 2; taken.has(n.toLowerCase()); i++) n = `${base} ${i}.${ending}`; return n;
}
/** One line that says where a thing went, or with whom. */
export interface Move { note: string; day: number; line: string; step: Movement.Step }
export function moves(path: string, index: Index): Move[] {
  const out: Move[] = []; for (const [note, { n: day }] of index.days) { const text = index.text(note); if (!/^#+\s+Movement/im.test(text)) continue; for (const line of Movement.split(body(text)).lines) { const step = Movement.step(line, day, index); if (step?.whom === path) out.push({ note, day, line, step }); } }
  return out.sort((a, b) => a.day - b.day);
}
/** What a move is made of. `with` and `place` are links without their brackets. */
export interface Going { how: 'with' | 'arrives' | 'leaves'; with: string; place: string; way: Movement.Way; day: WorldDate }
export function wrongMove(g: Going, path: string, index: Index): string | undefined {
  if (g.day.problem) return g.day.problem; const by = g.with ? index.find(g.with) : undefined; if (g.with && (!by || by === path)) return `It can’t go with ${label(g.with)}.`;
  return g.how !== 'with' && g.place && !index.isPlace(index.find(g.place) ?? '') ? `${label(g.place)} isn’t a place in the vault.` : undefined;
}
export function going(path: string, g: Going, index: Index): Change {
  const me = index.find(last(path)) === path ? last(path) : `${path}|${last(path)}`, by = g.with ? ` with [[${g.with}]]` : '';
  return written(`## Movement\n- [[${me}]] ${g.how === 'with' ? `is${by}` : `${g.how} [[${g.place}]]${by}${by ? '' : ` | ${g.way}`}`}`, g.day, [], '', index);
}
/** The day's note without a move. An emptied heading goes too. */
export function unmoved(m: Move, index: Index): Change {
  const before = index.text(m.note), lines = before.split('\n'); let inside = false, done = false;
  const left = lines.filter(l => { if (/^#+\s/.test(l)) inside = /^#+\s+Movement:?\s*$/i.test(l); if (done || !inside || l.trim() !== m.line) return true; done = true; return false; });
  const kept = left.filter((l, i) => !/^#+\s+Movement:?\s*$/i.test(l) || !(left.slice(i + 1).find(x => x.trim())?.startsWith('#') ?? true));
  return { path: m.note + '.md', before, after: kept.length === left.length ? left.join('\n') : kept.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n' };
}
