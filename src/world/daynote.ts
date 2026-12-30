// A day's note in its parts: its story, what happened, whose span began or ended, and who went where. Each line can be changed by itself, and what isn't changed stays word for word.
import type { WorldDate } from './calendar';
import type { Change } from './edits';
import { dayNote } from './entry';
import { Index, TOP, body, last, target } from './index';
import * as Movement from './movement';

export type Part = 'events' | 'span' | 'movement';
export const PARTS: Record<Part, { head: string; name: string; one: string }> = {
  events: { head: 'Events', name: 'Instant events', one: 'event' }, span: { head: 'Span', name: 'Spans', one: 'span' }, movement: { head: 'Movement', name: 'Movements', one: 'movement' },
};
export const ORDER = Object.keys(PARTS) as Part[];

/** What a line under Span can say, by what it is about. `at` is the word before its place, and `needs` says that it can't do without one. */
export const SAYS = {
  born: { say: 'is born', at: 'in' }, appears: { say: 'appears', at: 'in' }, dies: { say: 'dies', at: 'in' },
  made: { say: 'is made', at: 'in' }, destroyed: { say: 'is destroyed', at: 'in' },
  begins: { say: 'begins' }, ends: { say: 'ends' }, moves: { say: 'moves to', at: '', needs: true },
} as const satisfies Record<string, { say: string; at?: string; needs?: true }>;
export type Says = keyof typeof SAYS;
export type Goes = 'leaves' | 'arrives' | 'with';

/** One line. `line` is how it stands in the note, and empty for a new one. `raw` is one that can't be read, which is kept as it is. Links are as they are written, without their brackets. */
export interface Row { part: Part; line: string; raw?: true; text: string; who: string; does: Says | Goes; place: string; way: Movement.Way; by: string; colour?: string }
export interface Plan { story: string; rows: Record<Part, Row[]> }

export const blankRow = (part: Part): Row => ({ part, line: '', text: '', who: '', does: part === 'span' ? 'born' : 'leaves', place: '', way: 'foot', by: '' });
/** What can be said of the span of something: places begin and end, things are made, and the rest live. */
export function saysOf(who: string, index: Index): Says[] {
  const p = index.find(who); return p && index.isPlace(p) ? ['begins', 'ends', 'moves'] : p && index.isItem(p) ? ['made', 'destroyed', 'appears'] : ['born', 'appears', 'dies'];
}

const SPAN = /^(?:[-*] +)?\[\[([^\]]+)\]\] +(is born|born|appears?|dies|died|is made|made|is destroyed|destroyed|begins?|ends?|moves? +to)(?:(?: +(?:in|at|on|near))? +\[\[([^\]]+)\]\])?\.? *$/i;
const does = (said: string): Says => { const s = said.toLowerCase().replace(/^is /, ''); return s.startsWith('d') ? s.startsWith('des') ? 'destroyed' : 'dies' : s.startsWith('b') ? s === 'born' ? 'born' : 'begins' : s.startsWith('e') ? 'ends' : s.startsWith('a') ? 'appears' : s.startsWith('mo') ? 'moves' : 'made'; };

export function rowOf(line: string, part: Part, day: number, index: Index): Row {
  const row = { ...blankRow(part), line }, raw = (): Row => ({ ...row, raw: true, text: line });
  if (part === 'events') { const m = Movement.happening(line, day, index); return m ? { ...row, text: m.title, place: Movement.coloured(line).said.match(/\| *\[\[([^\]]+)\]\] *$/)?.[1] ?? '', ...(m.colour ? { colour: m.colour } : {}) } : raw(); }
  if (part === 'span') { const m = line.match(SPAN); return m && (Movement.life(line, day, index) || Movement.placeDay(line, index) || Movement.shift(line, index)) ? { ...row, who: m[1]!, does: does(m[2]!), place: m[3] ?? '' } : raw(); }
  const s = Movement.step(line, day, index); return s ? { ...row, who: s.who, does: !s.place ? 'with' : s.leaves ? 'leaves' : 'arrives', place: s.at, way: s.way, by: s.by ?? '' } : raw();
}

/** A row as it is written. One that still says what its line says keeps that line. */
export function lineOf(r: Row, day: number, index: Index): string {
  if (r.raw) return r.text.trim(); if (r.line && same(r, rowOf(r.line, r.part, day, index))) return r.line;
  const at = (word: string) => r.place ? `${word && ' ' + word} [[${r.place}]]` : '';
  if (r.part === 'events') return `- ${r.text.trim()}${r.place ? ` | [[${r.place}]]` : ''}${r.colour ? ` %%colour ${r.colour.slice(1)}%%` : ''}`;
  if (r.part === 'span') { const s: { say: string; at?: string } = SAYS[r.does as Says]; return `- [[${r.who}]] ${s.say}${s.at == null ? '' : at(s.at)}`; }
  return r.does === 'with' ? `- [[${r.who}]] is with [[${r.by}]]` : `- [[${r.who}]] ${r.does}${at('')}${r.by ? ` with [[${r.by}]]` : ''}${!r.by || r.way !== 'foot' ? ` | ${r.way}` : ''}`;
}
const bare = (r: Row): string => JSON.stringify([r.raw ?? false, r.text.trim(), r.who, r.does, r.place, r.way, r.by, r.colour ?? '']);
export const same = (a: Row, b: Row): boolean => bare(a) === bare(b);

export const label = (link: string): string => link.split('|')[1] ?? last(target(link));
/** A row in words. `name` is how its names are put. */
export function saying(r: Row, name: (link: string) => string = label): string {
  if (r.raw) return r.text.replace(/^[-*] +/, ''); if (r.part === 'events') return r.text.replace(/\[\[([^\]]+)\]\]/g, (_, l: string) => name(l));
  if (r.part === 'span') { const s: { say: string; at?: string } = SAYS[r.does as Says]; return `${name(r.who)} ${s.say}${r.place ? `${s.at ? ' ' + s.at : ''} ${name(r.place)}` : ''}`; }
  return r.does === 'with' ? `${name(r.who)} is with ${name(r.by)}` : `${name(r.who)} ${r.does === 'leaves' ? 'leaves' : 'arrives at'} ${name(r.place)}${r.by ? ` with ${name(r.by)}` : ''}${!r.by || r.way !== 'foot' ? ` ${Movement.WAYS[r.way]}` : ''}`;
}

/** What is wrong with a row, or nothing if it can be read. */
export function wrongRow(r: Row, day: number, index: Index): string | undefined {
  if (r.raw) return !r.text.trim() ? 'Take the empty line out, or write something in it.' : r.text.includes('\n') ? 'A line can’t have another line in it.' : undefined;
  if (r.line && same(r, rowOf(r.line, r.part, day, index))) return undefined;
  const there = (link: string) => index.find(link) ? undefined : `There is no note called ${label(link)} yet.`, land = (link: string) => there(link) ?? (index.isPlace(index.find(link)!) ? undefined : `${label(link)} isn’t a place.`);
  if (r.part === 'events') { if (!r.text.trim()) return 'Say what happened.'; if (/\n|\|(?![^[]*\]\])/.test(r.text)) return 'What happened can’t have a | in it.'; return r.place ? land(r.place) : undefined; }
  if (!r.who) return r.part === 'span' ? 'Say who or what it is about.' : 'Say who or what goes.'; const why = there(r.who); if (why) return why;
  if (r.does === 'with') return !r.by ? `Say whom ${label(r.who)} is with.` : there(r.by) ?? (index.find(r.by) === index.find(r.who) ? `${label(r.who)} can’t go with themselves.` : index.isPlace(index.find(r.by)!) ? `${label(r.by)} is a place.` : undefined);
  const needs = r.part === 'movement' || r.does === 'moves'; if (needs && !r.place) return `Say where ${label(r.who)} ${r.does === 'leaves' ? 'leaves from' : r.does === 'arrives' ? 'arrives' : 'moves to'}.`;
  return (r.place ? land(r.place) : undefined) ?? (r.by ? there(r.by) : undefined) ?? (rowOf(lineOf({ ...r, line: '' }, day, index), r.part, day, index).raw ? `“${saying(r)}” can’t be read.` : undefined);
}

export function planOf(path: string | undefined, day: number, index: Index): Plan {
  let story = path ? body(index.text(path)) : ''; const rows = {} as Record<Part, Row[]>;
  for (const p of ORDER) { const s = Movement.split(story, PARTS[p].head); story = s.story; rows[p] = s.lines.map(l => rowOf(l, p, day, index)); }
  return { story, rows };
}

/** A note with the lines under one of its headings changed. A heading that is left empty goes, and a new one stands before those that come after it. */
function put(text: string, part: Part, lines: string[]): string {
  const is = (l: string, p: Part) => new RegExp(`^#+\\s+${PARTS[p].head}:?\\s*$`, 'i').test(l), out: string[] = [], trim = () => { while (out.length && !out[out.length - 1]!.trim()) out.pop(); }; let inside = false, done = false, gap: string[] = [];
  const add = (head: string) => { trim(); if (out.length && out[out.length - 1] !== '---') out.push(''); out.push(head, ...lines); done = true; };
  for (const l of text.split('\n')) {
    if (/^#+\s/.test(l)) { const was = inside; inside = is(l, part); if (was && !inside) { if (done && lines.length) out.push(...gap); else { trim(); if (out.length && out[out.length - 1] !== '---') out.push(''); } } if (inside) { gap = []; if (!done && lines.length) { out.push(l, ...lines); done = true; } else trim(); continue; } }
    if (inside) gap = l.trim() ? [] : [...gap, l]; else out.push(l);
  }
  if (!done && lines.length) {
    const at = out.findIndex(l => ORDER.slice(ORDER.indexOf(part) + 1).some(p => is(l, p))), rest = at < 0 ? [] : out.splice(at); add(`## ${PARTS[part].head}`); if (rest.length) out.push('', ...rest);
  }
  trim(); return out.join('\n') + '\n';
}
/** The note with only what was changed written anew. `start` is what a note that isn't there yet begins with. */
export function rewritten(old: string, was: Plan, now: Plan, day: number, index: Index, start = ''): string {
  const lines = (p: Plan, part: Part) => p.rows[part].map(r => lineOf(r, day, index)); let t = old || start;
  if (now.story.trim() !== was.story.trim()) {
    // The story comes first, and then all that is under the headings.
    const top = t.match(TOP)?.[0]; t = [top, [now.story.trim(), ...ORDER.map(p => { const l = lines(now, p); return l.length ? `## ${PARTS[p].head}\n${l.join('\n')}` : ''; })].filter(Boolean).join('\n\n')].filter(Boolean).join('\n') + '\n'; return t;
  }
  for (const p of ORDER) { const a = lines(now, p); if (a.join('\n') !== lines(was, p).join('\n')) t = put(t, p, a); }
  return t;
}
/** What saves a day. A new one goes beside the days nearest to it, by the name it is given. */
export function saved(date: WorldDate, was: Plan, now: Plan, index: Index, name = date.name): Change {
  const { path, there } = dayNote(date, index), old = there ? index.text(path) : undefined, to = there ? path : path.slice(0, path.lastIndexOf('/') + 1) + name;
  return { path: to + '.md', before: old, after: rewritten(old ?? '', was, now, date.number, index, date.top) };
}
/** A line taken out of one day and put in another. */
export function moved(path: string, r: Row, to: WorldDate, index: Index): Change[] {
  const n = index.days.get(path)!.n, was = planOf(path, n, index), now: Plan = { ...was, rows: { ...was.rows, [r.part]: was.rows[r.part].slice() } }, at = now.rows[r.part].findIndex(x => x.line === r.line); now.rows[r.part].splice(at, 1);
  const { path: p, there } = dayNote(to, index), old = planOf(there ? p : undefined, to.number, index), text = index.text(path);
  return [{ path: path + '.md', before: text, after: rewritten(text, was, now, n, index) }, saved(to, old, { ...old, rows: { ...old.rows, [r.part]: [...old.rows[r.part], r] } }, index)];
}
