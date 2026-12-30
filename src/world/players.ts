// Those who play: a portrait, what there is to note about them, and which characters they played in which campaigns.
import { Index, last, links } from './index';
import { isWords, label, words } from './characters';
import { NoteDoc, natural } from './note';
import { setting } from './place';
import { parts, retold } from './things';
import type { Played } from './sessions';

/** One campaign or one shot, as a link without its brackets or as plain words after a "\n", and so with the characters. `raw` is how it is written now. */
export interface Part { campaign: string; characters: string[]; raw?: string }
export interface Player { path: string; name: string; picture?: string; text: string; played: Part[]; rest: string }
const HEADS = ['Campaigns', 'One Shots'] as const, bare = (l: string): string => l.trim().replace(/^[-*]\s*/, '');
export const nobodyYet = (): Player => ({ path: '', name: '', text: '', played: [], rest: '' });

function partsOf(body: string): Part[] {
  const out: Part[] = [];
  for (const l of body.split('\n')) {
    if (!l.trim()) continue; const all = links(l), at = out.at(-1);
    if (!/^\s/.test(l) || !at) out.push({ campaign: all[0] ?? words(bare(l)), characters: all.slice(1), raw: l }); else { at.raw += '\n' + l; at.characters.push(...(all.length ? all : [words(bare(l))])); }
  }
  return out;
}
export function player(path: string, index: Index): Player {
  const doc = new NoteDoc(index.text(path)), { picture, text } = parts(doc.preamble);
  return { path, name: last(path), picture, text, played: HEADS.flatMap(h => partsOf(doc.section(h) ?? '')), rest: doc.sections.filter(s => !HEADS.some(h => h.toLowerCase() === s.heading.toLowerCase())).map(s => `## ${s.heading}\n${s.body.trim()}`).join('\n\n') };
}
export const players = (index: Index): Player[] => index.players.map(p => player(p, index)).sort((a, b) => natural(a.name, b.name));
/** The names of the characters a player's note says they played. A note without those lists means everyone it links to. */
export function theirs(path: string, index: Index): string[] {
  const t = index.text(path), doc = new NoteDoc(t); return (HEADS.some(h => doc.section(h) != null) ? player(path, index).played.flatMap(p => p.characters.filter(c => !isWords(c))) : links(t)).map(l => last(l.split('|')[0]!.split('#')[0]!));
}
const named = (p: Part[]): string => JSON.stringify(p.map(x => [x.campaign, x.characters]));
export const same = (a: Player, b: Player): boolean => a.name.trim() === b.name.trim() && a.text.trim() === b.text.trim() && a.picture === b.picture && named(a.played) === named(b.played);
const shown = (v: string): string => isWords(v) ? v.slice(1) : `[[${v}]]`;
/** The note with what changed. `text` is empty for a new one. A campaign whose characters stay the same stays as it is written. */
export function rewritten(text: string, was: Player, now: Player, index: Index): string {
  const t = was.path ? text : setting('type', 'player', text), told = now.text.trim() !== was.text.trim() || now.picture !== was.picture, moved = named(now.played) !== named(was.played); if (!told && !moved) return t; const doc = new NoteDoc(t);
  if (told) doc.preamble = retold(doc.preamble, was, now).replace(/^\n$/, '');
  if (moved) {
    const one = (p: Part) => { const at = index.find(p.campaign); return at ? index.isOneShot(at) : /^One Shot/i.test(label(p.campaign)); };
    HEADS.forEach((h, i) => {
      const all = now.played.filter(p => p.campaign && one(p) === !!i); if (!all.length) { doc.removeSection(h); return; }
      const body = all.map(p => was.played.find(o => named([o]) === named([p]))?.raw ?? [`- ${shown(p.campaign)}`, ...p.characters.map(c => `\t- ${shown(c)}`)].join('\n')).join('\n') + '\n';
      if (doc.section(h) != null) doc.setSection(h, body); else doc.sections.splice(i && doc.section(HEADS[0]) != null ? doc.sections.findIndex(s => s.heading.toLowerCase() === 'campaigns') + 1 : 0, 0, { heading: h, body });
    });
  }
  return doc.text;
}
/** What a player played, by campaign: what their note says, and what the sessions tell. */
export interface Row { campaign: string; path?: string; one: boolean; characters: { name: string; path?: string }[]; sessions: number }
export function rows(p: Player, all: Played, index: Index): Row[] {
  const out = new Map<string, Row>(), row = (c: string) => { let r = out.get(c); if (!r) out.set(c, r = { campaign: c, path: all.notes[c], one: all.notes[c] ? all.ones.includes(c) : /^One Shot/i.test(c), characters: [], sessions: 0 }); return r; };
  const add = (r: Row, v: string) => { const to = isWords(v) ? undefined : index.find(v), name = to ? last(to) : label(v); if (!r.characters.some(c => c.name === name)) r.characters.push({ name, path: to }); };
  for (const x of p.played) { const to = isWords(x.campaign) ? undefined : index.find(x.campaign), r = row(to ? last(to) : label(x.campaign)); for (const c of x.characters) add(r, c); }
  for (const { session: s } of all.sessions) { const mine = s.characters.filter(c => s.players[c] === p.name); if (!mine.length) continue; const r = row(s.campaign); r.sessions++; for (const c of mine) add(r, c); }
  return [...out.values()].sort((a, b) => Number(a.one) - Number(b.one) || natural(a.campaign, b.campaign));
}
