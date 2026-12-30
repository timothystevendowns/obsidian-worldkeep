// Changing a place: its name, what it is, and the days it began and ended. A new day goes in the place's own note and moves its line under Span,
// which the globe reads, with the words that say it was founded.
import { MAP, ORBITS, REGIONS, SHAPE, WIDTH, goesRound, innerOf, mapOf, parentOf } from './atlas';
import { ownCampaigns, ownFactions, withCampaigns, withFactions } from './belong';
import { WorldDate, numberOf } from './calendar';
import type { Change } from './edits';
import { dayNote, written } from './entry';
import { MOON, WORLD } from './kinds';
import { DISTANCE, SIZE, measures } from './moons';
import { Index, Problem, TOP, body, last, links, property, target } from './index';
export { property } from './index';
import * as Movement from './movement';
import { naming, wrong as wrongName } from './pins';
import { NoteDoc } from './note';
import type { Setup } from './setup';

/** `within` is the place it is part of, `map` the file of its own map, `km` how wide that is, and `globe` whether it is shown as one. A moon has a `size`, and is `far` from the world, in kilometres. */
export interface Facts { path: string; name: string; kind: string; start?: WorldDate; end?: WorldDate; within?: string; map?: string; km?: number; globe?: boolean; size?: number; far?: number; /** The world that a moon or another world goes round. */ orbits?: string; /** What its note says before its first heading, just as it is written. */ about?: string; aliases?: string[]; /** The ones its own note names. */ factions?: string[]; campaigns?: string[] }
/** An event location has its day in its name. */
export const isEvent = (f: Facts): boolean => f.kind === 'event location';

/** Only that property's line changes; one that isn't there is added at the end of them. */
export function setting(key: string, value: string, text: string): string {
  const now = value ? `${key}: ${value}` : `${key}:`, top = text.match(TOP)?.[0]; if (top == null) return `---\n${now}\n---\n${text}`;
  const lines = top.split('\n'), i = lines.findIndex(l => l.startsWith(key + ':'));
  if (i >= 0) lines[i] = now; else lines.splice(lines.length - 1, 0, now);
  return lines.join('\n') + text.slice(top.length);
}
/** Takes a property out. */
export const unset = (key: string, text: string): string => { const top = text.match(TOP)?.[0]; return top ? top.split('\n').filter(l => !l.startsWith(key + ':')).join('\n') + text.slice(top.length) : text; };
/** What to write in a link to a day. */
export function linkTo(d: WorldDate, index: Index): string { const p = dayNote(d, index).path, n = last(p); return !index.has(p) || index.find(n) === p ? n : `${p}|${n}`; }
/** The world that another goes round, and how far away from it. */
export interface Way { orbits?: string; far?: number }
/** What the world's settings change in its own note. A world with a name that has no note yet gets one, as it is a place too. */
export function worldNote(now: Setup, was: Setup, index: Index, home: string, way?: Way): Change[] {
  const { world } = index, path = world ?? home + now.name; if (!world && (!now.name || index.names.has(now.name.toLowerCase()) || wrongName(now.name, index))) return []; const before = world && index.text(world); let own = before ?? '---\ntype: world\nmain world: true\n---\n';
  const put = (key: string, from: string | undefined, to: string | undefined) => { if (before != null && from === to) return; own = to ? setting(key, to, own) : unset(key, own); }, link = (f?: string) => { if (!f) return undefined; const n = last(f), had = index.pictures.get(n.normalize('NFC').toLowerCase()); return `"[[${had == null || had === f ? n : f}]]"`; };
  put(MAP, link(was.map), link(now.map)); const km = (n: number) => String(Math.round(n * 100) / 100); put(WIDTH, km(was.km), km(now.km)); put(REGIONS, link(was.regions), link(now.regions)); put(SHAPE, was.shape, now.shape);
  if (way) { own = way.orbits ? setting(DISTANCE, km(way.far ?? 0), setting(ORBITS, `"[[${naming(way.orbits, index)}]]"`, own)) : unset(DISTANCE, unset(ORBITS, own)); } return own === before ? [] : [{ path: path + '.md', before, after: own }];
}
/** The days whose Span says the place began or ended. */
function days(path: string, index: Index): { note: string; day: number; begins: boolean }[] {
  return [...index.days].flatMap(([note, { n: day }]) => {
    return Movement.split(index.text(note), 'Span').lines.flatMap(l => { const m = Movement.placeDay(l, index); return m?.path === path ? [{ note, day, begins: m.begins }] : []; });
  });
}
const aboutOf = (text: string): string => new NoteDoc(text).preamble.trim();
export function facts(path: string, index: Index): Facts {
  if (!index.has(path)) throw new Problem(`${last(path)} isn’t in the vault under that name any more.`);
  const text = index.text(path), told = days(path, index);
  const day = (key: string, begins: boolean) => { const p = property(key, text), n = told.find(d => d.begins === begins)?.day ?? (p ? index.dayOf(links(p)[0] ?? p) : undefined); return n == null ? undefined : WorldDate.of(n); };
  const own = path === index.world ? mapOf(path, index) : innerOf(path, index), kind = (property('type', text) ?? '').replace(/["']/g, ''); return { path, name: last(path), kind, ...(kind === MOON ? measures(text) : kind === WORLD ? { far: measures(text).far } : {}), ...(kind === MOON || kind === WORLD ? { orbits: goesRound(path, index) } : {}), within: parentOf(path, index), map: own?.map || undefined, km: own?.km, globe: own?.globe, start: day('start', true), end: day('end', false), about: aboutOf(text), aliases: new NoteDoc(text).list('aliases').map(a => a.replace(/^["']|["']$/g, '')), factions: ownFactions(text), campaigns: ownCampaigns(text) };
}
const eventDay = (name: string): number | undefined => { const m = name.match(/^\d+-\d+-\d+(?= )/); return m ? numberOf(m[0]) : undefined; };
/** Why the changes can't be made, or nothing if they can. `end` is where the timeline stops. */
export function wrong(now: Facts, was: Facts, index: Index, end: number): string | undefined {
  const name = now.name.trim().normalize('NFC');
  if (name !== was.name) {
    const why = wrongName(name, index, was.name); if (why) return why;
  }
  if (isEvent(now)) { const day = eventDay(name); return day == null ? 'An event location starts with its day, like “1353-12-14 Rift”.' : WorldDate.of(day).problem; }
  for (const d of [now.start, now.end]) { const why = d?.problem; if (why) return why; }
  return now.start && now.end && now.end.number < now.start.number ? 'It can’t end before it begins.' : undefined;
}

/** The changes to the notes for all but the name, which Obsidian itself changes first, along with the links to it. `path` and `name` are what the place is called by now. */
export function redated(now: Facts, was: Facts, path: string, name: string, index: Index): { changes: Change[]; told: string[] } {
  const texts = new Map<string, string | undefined>(), told: string[] = [], left: string[] = [], read = (p: string) => texts.has(p) ? texts.get(p) ?? '' : index.text(p);
  let own = read(path);
  if (now.kind !== was.kind) { own = setting('type', now.kind, own); told.push(`is now a ${now.kind}`); }
  const differ = (k: 'aliases' | 'factions' | 'campaigns') => JSON.stringify(now[k] ?? []) !== JSON.stringify(was[k] ?? []);
  if (now.about != null && now.about.trim() !== (was.about ?? '').trim()) { const doc = new NoteDoc(own), about = now.about.trim(); doc.preamble = about + (about ? '\n' : '') + (about && doc.sections.length ? '\n' : ''); own = doc.text; }
  if (differ('aliases')) { const doc = new NoteDoc(own); doc.setList('aliases', now.aliases ?? []); own = doc.text; }
  if (differ('factions')) own = withFactions(own, now.factions ?? []); if (differ('campaigns')) own = withCampaigns(own, now.campaigns ?? []);
  // A moon says how big it is and how far away. Its picture goes round it, so it needs no width of its own.
  const moon = now.kind === MOON; if (moon) { for (const [key, a, b, says] of [[SIZE, was.size, now.size, 'has another size'], [DISTANCE, was.far, now.far, 'is at another distance']] as const) if (b != null && a !== b) { own = setting(key, String(Math.round(b * 100) / 100), own); if (a != null) told.push(says); } if (now.map !== was.map || was.kind !== MOON) own = unset(WIDTH, unset(SHAPE, own)); }
  else if (was.kind === MOON) { own = unset(SIZE, unset(DISTANCE, own)); was = { ...was, km: undefined, globe: undefined }; }
  // What goes round a world says which, unless it is a moon of the main one that says nothing else.
  const goes = moon || now.kind === WORLD; if (goes && (now.orbits !== was.orbits || was.kind !== now.kind)) { own = now.orbits && !(moon && now.orbits === index.world && !was.orbits) ? setting(ORBITS, `"[[${naming(now.orbits, index)}]]"`, own) : unset(ORBITS, own); if (was.orbits || !moon && now.orbits) told.push(now.orbits ? `goes round ${last(now.orbits)}` : 'goes round nothing any more'); } else if (!goes && was.orbits) own = unset(ORBITS, own);
  if (now.kind === WORLD) { if (!now.orbits) own = unset(DISTANCE, own); else if (now.far != null && now.far !== was.far) own = setting(DISTANCE, String(Math.round(now.far * 100) / 100), own); } else if (!moon && was.kind === WORLD) own = unset(DISTANCE, own);
  // Another world has a width and a shape even while it is all sea.
  const apart = now.kind === WORLD && path !== index.world, spread = !!now.map || apart;
  // Where a note says itself what it lies in, that has to follow.
  if (now.within !== was.within && property('location', own) != null) own = setting('location', now.within && now.within !== index.world ? `"[[${naming(now.within, index)}]]"` : '', own);
  if (now.map !== was.map || !moon && spread && now.km !== was.km) {
    if (now.map !== was.map) { own = unset(REGIONS, own); const n = last(now.map ?? ''), had = index.pictures.get(n.normalize('NFC').toLowerCase()), one = had == null || had === now.map; own = now.map ? setting(MAP, `"[[${one ? n : now.map}]]"`, own) : unset(MAP, own); told.push(moon ? now.map ? 'has a new picture' : 'has no picture any more' : now.map ? 'has a map of its own' : 'has no map of its own any more'); }
    if (!moon) own = spread ? setting(WIDTH, String(now.km ?? 10), own) : unset(WIDTH, own);
  }
  // A world says which it is. Any other place's map is flat unless it says it is a globe.
  if (moon) { /* always round */ } else if (spread && (now.map !== was.map || !!now.globe !== !!was.globe || apart && now.globe !== was.globe)) own = now.globe ? setting(SHAPE, 'globe', own) : now.kind === WORLD ? setting(SHAPE, 'flat', own) : unset(SHAPE, own); else if (!now.map && was.map) own = unset(SHAPE, own);
  if (isEvent(now)) { const d = eventDay(name); if (name !== was.name && d != null && property('date', own) != null) own = setting('date', WorldDate.of(d).name, own); }
  else for (const [key, from, to, begins] of [['start', was.start, now.start, true], ['end', was.end, now.end, false]] as const) {
    if (from?.number === to?.number) continue;
    own = setting(key, to ? `"[[${linkTo(to, index)}]]"` : '', own);
    told.push(to ? `${begins ? 'begins' : 'ends'} on ${to.title}` : `has no ${begins ? 'first' : 'last'} day`);
    let story = ''; const events: string[] = [];
    for (const d of days(path, index)) {
      if (d.begins !== begins) continue;
      const x = taken(read(d.note), path, begins, !!to, index);
      if (x.story) story = x.story;
      events.push(...x.events);
      if (links(x.rest).some(l => index.find(l) === path)) left.push(WorldDate.of(d.day).title);
      texts.set(d.note, x.rest);
    }
    if (!to) continue;
    const link = index.find(name) === path ? name : `${path}|${name}`, add = [story, events.length ? '## Events\n' + events.join('\n') : '', `## Span\n- [[${link}]] ${begins ? 'begins' : 'ends'}`].filter(Boolean).join('\n\n');
    const there = written('', to, [], '', index), note = there.path.slice(0, -3), c = written(add, to, [], '', index, read(note));
    texts.set(note, c.after);
  }
  texts.set(path, own);
  // A day that only told of this goes too, unless something links to it.
  for (const [p, t] of texts) if (t != null && !body(t) && index.days.has(p) && index.text(p) && !index.all.some(q => links(read(q)).some(l => last(target(l)) === last(p)))) texts.set(p, undefined);
  if (left.length) told.push(`is still spoken of in the story on ${left.join(' and ')}`);
  return { changes: [...texts].map(([p, after]) => ({ path: p + '.md', before: index.has(p) ? index.text(p) : undefined, after })), told };
}

/** A day's note without the line that says a place began or ended, and, if it is to move, without the event and the paragraph that only say it was founded. */
function taken(text: string, path: string, begins: boolean, moving: boolean, index: Index): { rest: string; story: string; events: string[] } {
  const out: string[] = [], events: string[] = []; let story = '', part = '';
  const founded = (l: string) => { const first = links(l)[0]; return begins && moving && !!first && index.find(first) === path && /\]\] is (founded|built)\b/.test(l); };
  for (const l of text.split('\n')) {
    const h = l.match(/^#+\s+(\w+):?\s*$/); if (h) part = h[1]!.toLowerCase(); else if (l.startsWith('#')) part = 'other';
    if (part === 'span') { const m = Movement.placeDay(l.trim(), index); if (m?.path === path && m.begins === begins) continue; }
    if (part === 'events' && founded(l)) { events.push(l); continue; }
    // One sentence on its own: with more in the paragraph, it is left for the writer.
    if (!part && !story && founded(l) && /^(The \w+ of )?\[\[[^\]]+\]\] is [^.]*\.\s*$/.test(l)) { story = l.trim(); continue; }
    out.push(l);
  }
  // A heading with nothing left under it goes as well.
  const kept = out.filter((l, i) => !/^##\s+(Events|Span):?\s*$/.test(l) || !(out.slice(i + 1).find(x => x.trim())?.startsWith('#') ?? true)), body = kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { rest: body ? body + '\n' : '', story, events };
}
