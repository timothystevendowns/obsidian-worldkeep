// Where the vault's shops, taverns, farms and temples are, and the page that lists the shops and taverns by town.
import { root } from './atlas';
import type { Change } from './edits';
import { isFaith } from './factions';
import { Index, Problem, last, links, order, property, target } from './index';
import { NoteDoc, cell, natural } from './note';
import { LABELS, Trade, tradeOf } from './trade';

/** A place that shops can be in. `folder` is where its note is, and `own` is set if the folder is the place's own. */
export interface Town { path: string; name: string; folder: string; kind: string; own: boolean }
export interface Shop { path: string; name: string; trade: Trade; what?: string; at?: string; links: Set<string> }
const folderOf = (p: string): string => p.slice(0, p.lastIndexOf('/')), under = (p: string, t: Town): boolean => p.startsWith(t.folder + '/');
export const isDistrict = (t: Town): boolean => t.kind === 'district';
export const isSettlement = (t: Town): boolean => ['city', 'town', 'village', 'hamlet', 'district', 'fort', 'settlement'].includes(t.kind);
/** The size of settlement a place suggests. */
export const sizeOf = (t: Town): string | undefined => ({ city: 'City', district: 'City', town: 'Town', village: 'Village', settlement: 'Village', fort: 'Village', hamlet: 'Hamlet' } as Record<string, string>)[t.kind];
const byName = (a: { name: string; path: string }, b: { name: string; path: string }): number => natural(a.name, b.name) || order(a.path, b.path);

export function scan(index: Index): { towns: Town[]; shops: Shop[] } {
  const towns: Town[] = [], shops: Shop[] = [];
  for (const path of index.all) {
    if (!index.isPlace(path) ) continue; const d = new NoteDoc(index.text(path)), name = last(path), kind = (d.value('type') ?? '').toLowerCase(), trade = tradeOf(kind), folder = folderOf(path);
    if (!trade) { towns.push({ path, name, folder, kind, own: last(folder) === name }); continue; }
    const v = (k: string) => d.value(k)?.replace(/\[\[|\]\]/g, '') || undefined, religion = v('religion'), join = (...l: (string | undefined)[]) => l.filter(Boolean).join(' '), at = v('location');
    shops.push({ path, name, trade, at: at && last(target(at)), links: new Set(links(d.preamble).map(l => last(target(l)))), what: trade === 'shop' ? v('shop_type') : trade === 'tavern' ? join(v('quality'), v('tavern_kind') ?? 'Tavern') : trade === 'farm' ? join(v('farm_type') === 'Mixed' ? '' : v('farm_type'), v('farm_size') ?? 'Farm') : religion ? `Temple of ${religion}` : v('temple_size') ?? 'Temple' });
  }
  return { towns: towns.sort(byName), shops: shops.sort(byName) };
}
/** Whether a shop is at a place: its note says so, it is filed under the place's own folder, or it is beside the place's note and links to it. */
export const isAt = (s: Shop, t: Town): boolean => s.at === t.name || (t.own ? under(s.path, t) : folderOf(s.path) === t.folder && s.links.has(t.name) && !s.at);
/** The part of a shop's folder below a place, such as a district. */
export const area = (s: Shop, t: Town): string => { const f = folderOf(s.path); return f.startsWith(t.folder + '/') ? f.slice(t.folder.length + 1).replace(/\//g, ' › ') : ''; };
export const districts = (t: Town, towns: Town[]): Town[] => t.own && !isDistrict(t) ? towns.filter(d => isDistrict(d) && d.path !== t.path && under(d.path, t)) : [];

export interface Religion { name: string; group: string }
/** The vault's religions, each followed by its gods. */
export function religions(index: Index): Religion[] {
  return index.labelled('factions').filter(p => isFaith((property('kind', index.text(p)) ?? '').replace(/["']/g, ''))).map(p => ({ name: last(p), group: last(index.around(p)[0] ?? p) })).sort((a, b) => natural(a.group, b.group) || +(b.name === b.group) - +(a.name === a.group) || natural(a.name, b.name));
}

/** Lists a new place on the note of the place it is in, unless that links to it already. */
export function listed(name: string, trade: Trade, text: string): string {
  if (text.includes(`[[${name}]]`)) return text; const d = new NoteDoc(text), h = LABELS[trade].list, had = (d.section(h) ?? '').replace(/\n+$/, ''); d.setAtEnd(h, `${had}${had ? '\n' : ''}- [[${name}]]\n`); return d.text;
}

/** The town a shop is in, and its district there. */
export function townOf(s: Shop, towns: Town[]): [Town?, Town?] {
  const isTown = (t: Town) => isSettlement(t) && !isDistrict(t), above = (p: string) => towns.filter(t => t.own && under(p, t)).sort((a, b) => b.folder.length - a.folder.length), named = towns.filter(t => t.name === s.at), l = named.find(t => under(s.path, t)) ?? named[0];
  if (l) { if (isTown(l)) return [l]; const t = above(l.path).find(isTown); return t ? [t, isDistrict(l) ? l : undefined] : [l]; }
  const up = above(s.path), t = up.find(isTown), beside = (x: Town) => x.folder === folderOf(s.path);
  return t ? [t, up.find(isDistrict) ?? towns.find(x => isDistrict(x) && beside(x))] : [towns.find(x => isTown(x) && beside(x) && s.links.has(x.name)) ?? up[0]];
}
// Obsidian doesn't show these, and leaves them out of the website.
const START = '%% Worldkeep rewrites this list. Write above or below it. %%', END = '%% End of the list %%', OLD = START.replace('Worldkeep', 'World Builder');
/** The page of shops and taverns brought up to date. It is only made, or the list put on it, with `adding`. */
export function listPage(index: Index, adding = false): { change: Change; count: number } | undefined {
  // The list is kept in whichever note has it.
  const had = index.holding(START) ?? index.holding(OLD), path = had ?? root(index) + 'Shops and Taverns', old = index.has(path) ? index.text(path) : undefined; if (!adding && !had) return undefined;
  const { towns, shops } = scan(index), many = new Map<string, number>(), by = new Map<Town | undefined, { s: Shop; d?: Town }[]>(); for (const p of index.all) { const n = last(p).toLowerCase(); many.set(n, (many.get(n) ?? 0) + 1); }
  const link = (x: { path: string; name: string }, inCell = false) => many.get(x.name.toLowerCase())! > 1 ? `[[${x.path}${inCell ? '\\|' : '|'}${x.name}]]` : `[[${x.name}]]`, all = shops.filter(s => s.trade === 'shop' || s.trade === 'tavern');
  for (const s of all) { const [t, d] = townOf(s, towns); by.set(t, [...by.get(t) ?? [], { s, d }]); }
  const list = [...by].sort(([a], [b]) => a && b ? natural(a.name, b.name) : a ? -1 : 1).map(([t, l]) => { const d = l.some(x => x.d); return `## ${t ? link(t) : 'Elsewhere'}\n\n| Name | Kind |${d ? ' District |' : ''}\n| --- | --- |${d ? ' --- |' : ''}\n` + l.map(x => `| ${link(x.s, true)} | ${cell(x.s.what ?? LABELS[x.s.trade].name)} |${d ? ` ${x.d ? link(x.d, true) : ''} |` : ''}`).join('\n'); }).join('\n\n');
  // A comment right under a table would be read as a row of it.
  const block = `${START}\n\n${list}\n\n${END}`, a = old ? Math.max(old.indexOf(START), old.indexOf(OLD)) : -1; let after = `Every shop and tavern, by town.\n\n${block}\n`;
  if (a >= 0) { const b = old!.indexOf(END, a); if (b < 0) throw new Problem('The Shops and Taverns page has lost the comment that ends its list. Delete the list from the page and make it again.'); after = old!.slice(0, a) + block + old!.slice(b + END.length); }
  else if (old != null) after = old + (!old ? '' : old.endsWith('\n') ? '\n' : '\n\n') + block + '\n';
  return { change: { path: path + '.md', before: old, after }, count: all.length };
}
