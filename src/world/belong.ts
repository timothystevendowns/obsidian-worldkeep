// What a list can be filtered by that is told elsewhere: the campaigns a note is part of, and where someone or something was last.
import { people, person, rewritten } from './characters';
import { links, target, last, property, TOP, Index } from './index';
import { played } from './sessions';
import { NoteDoc } from './note';
import { kindOf, noteOf } from './records';
import { thing } from './things';
import type { Timeline } from './timeline';

/** The campaigns a note names itself, as links. */
export const ownCampaigns = (text: string): string[] => named(text, /^(?:campaigns?|games):.*(?:\n[ \t]*- .*)*/m);
/** The factions a note names itself, as links. */
export const ownFactions = (text: string): string[] => named(text, /^factions?:.*(?:\n[ \t]*- .*)*/m);
const named = (text: string, key: RegExp): string[] => links((text.match(TOP)?.[0] ?? '').match(key)?.[0] ?? '').map(target);

const sided = new WeakMap<Index, Map<string, Set<string>>>();
/** Everyone, every place and every other note that belongs to a faction, with the names of all it belongs to and what those are part of. It is told by its own note, or by the faction's, and for a day or an event by what is written of it. */
export function factionsOf(index: Index): Map<string, Set<string>> {
  const had = sided.get(index); if (had) return had; const out = new Map<string, Set<string>>(); sided.set(index, out);
  const add = (path: string, link: string) => { const f = index.has(link) ? link : index.find(link); if (!f || f === path || !index.isFaction(f)) return; const s = out.get(path) ?? new Set<string>(); out.set(path, s); for (const x of [f, ...index.around(f)]) s.add(last(x)); }, cast = new Set(index.characters);
  for (const p of people(index)) for (const l of [...p.factions, ...p.religions, ...p.species]) if (!l.startsWith('\n')) add(p.path, target(l));
  for (const p of index.all) {
    if (cast.has(p)) continue; const text = index.text(p);
    if (index.isFaction(p)) { for (const l of thing(p, index).places) { const at = l.startsWith('\n') ? undefined : index.find(l); if (at) add(at, p); } continue; }
    if (index.days.has(p) || index.events.has(p)) { for (const l of index.linked(text)) add(p, l); continue; }
    for (const l of [...ownFactions(text), ...named(text, /^religions?:.*(?:\n[ \t]*- .*)*/m), ...named(text, /^(?:owners?|carried by):.*(?:\n[ \t]*- .*)*/m)]) add(p, l);
  }
  return out;
}
/** Who and what belongs to each faction, by its name. */
export function membersOf(index: Index): Map<string, string[]> { const out = new Map<string, string[]>(); for (const [p, l] of factionsOf(index)) for (const f of l) { const m = out.get(f); if (m) m.push(p); else out.set(f, [p]); } return out; }

const known = new WeakMap<Index, Map<string, Set<string>>>();
/** Every note that is part of a campaign or a one shot, with the names of all it is part of: those it names itself, those whose notes link to it, and those whose days and sessions tell of it. */
export function campaignsOf(index: Index): Map<string, Set<string>> {
  const had = known.get(index); if (had) return had; const out = new Map<string, Set<string>>(); known.set(index, out);
  const add = (path: string | undefined, campaign: string) => { if (!path) return; const s = out.get(path); if (s) s.add(campaign); else out.set(path, new Set([campaign])); };
  const all = new Set(index.campaigns);
  for (const c of all) { add(c, last(c)); for (const p of index.linked(index.text(c))) if (!all.has(p)) add(p, last(c)); }
  for (const p of index.all) for (const l of ownCampaigns(index.text(p))) { const c = index.find(l); if (c && all.has(c)) add(p, last(c)); }
  for (const c of index.characters) { const part = index.text(c).match(/^#+ (?:Campaigns And One Shots|Campaigns) *\n([\s\S]*?)(?=\n#|$(?![\s\S]))/m)?.[1]; for (const l of links(part ?? '')) { const p = index.find(l); if (p && all.has(p)) add(c, last(p)); } }
  // A day that names a campaign tells of what happened in it.
  for (const d of index.days.keys()) { const here = index.linked(index.text(d)), of = [...here].filter(p => all.has(p)); if (of.length) for (const c of of) { add(d, last(c)); for (const p of here) if (!all.has(p)) add(p, last(c)); } }
  for (const { session: s } of played(index).sessions) {
    for (const n of s.characters) { const p = index.find(n); if (p && index.isCharacter(p)) add(p, s.campaign); }
    for (const a of s.awards) add(noteOf(index, kindOf(a), a.name), s.campaign);
  }
  return out;
}

/** Where everyone and everything was last, by the days' own movement lines, or else by the last thing that happened to them. */
export function whereabouts(index: Index, line: Timeline | undefined): Map<string, string> {
  const out = new Map<string, string>(), at = new Map<string, number>(); if (!line) return out;
  const put = (who: string, day: number, place: string) => { if (place && day >= (at.get(who) ?? -Infinity)) { at.set(who, day); out.set(who, place); } };
  for (const m of line.moves) put(m.whom, m.day, m.place); const moved = new Set(out.keys());
  for (const h of line.happened) if (h.place) for (const l of links(h.title)) { const p = index.find(l); if (p && !moved.has(p) && !index.isPlace(p)) put(p, h.day, h.place); }
  return out;
}
/** A place and all it lies in, by name. */
export const within = (place: string | undefined, index: Index): string[] => place ? [place, ...[...index.around(place)].reverse()].map(last) : [];
/** A note that names these campaigns itself. */
export const withCampaigns = (text: string, now: string[]): string => listing(text, 'campaigns', ['campaign', 'game', 'games'], now);
/** A note that names these factions itself. */
export const withFactions = (text: string, now: string[]): string => listing(text, 'factions', ['faction'], now);
/** The note of someone or something that joins a faction, or leaves it. A character's own lists are kept as they are written. */
export function joined(path: string, faction: string, on: boolean, index: Index): string {
  const text = index.text(path), here = (l: string) => index.find(target(l)) === faction, link = index.find(last(faction)) === faction ? last(faction) : `${faction}|${last(faction)}`;
  if (index.isCharacter(path)) {
    const was = person(path, index, new Map()), now = { ...was }, to = /^(religion|god)$/.test((property('kind', index.text(faction)) ?? '').replace(/["']/g, '').trim().toLowerCase()) ? 'religions' as const : 'factions' as const;
    if (on) { if (!was[to].some(here)) now[to] = [...was[to], link]; } else for (const k of ['factions', 'religions', 'species'] as const) if (was[k].some(here)) now[k] = was[k].filter(l => !here(l));
    return rewritten(text, was, now, index);
  }
  const own = ownFactions(text); return on ? own.some(here) ? text : withFactions(text, [...own, link]) : own.some(here) ? withFactions(text, own.filter(l => !here(l))) : text;
}
function listing(text: string, key: string, old: string[], now: string[]): string {
  const doc = new NoteDoc(text); for (const k of old) if (doc.value(k) != null) { doc.setList(k, []); doc.front = doc.front.filter(f => f.key !== k); }
  doc.setList(key, now.map(c => `[[${c}]]`)); if (!now.length) doc.front = doc.front.filter(f => f.key !== key);
  // Only the properties change.
  const top = text.match(TOP)?.[0], rest = top ? text.slice(top.length) : (text ? '\n' + text : '\n'); return doc.front.length ? `---\n${doc.front.map(f => f.line).join('\n')}\n---${rest}` : rest.replace(/^\n/, '');
}
