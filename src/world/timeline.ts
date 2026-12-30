// The history of the world, read from the notes of its days.
import type { Phases } from './moons';
import { Told, calendars, toldCalendars, yearLength } from './calendar';
import { BREAK, Index, Problem, body, escape, isTags, last, links, order, plain, tags, target, trim, untagged, property } from './index';
import { SECOND } from './characters';
import { membersOf } from './belong';
import { told } from './events';
import * as Movement from './movement';

export interface Era { name: string; p: string; a: number; b: number }
/** Something the days link to, with its kind and, for places, where it lies. */
export interface Entity { n: string; k: string; w: string; /** The colours of a character or an item: the primary one, and the one it blends into. */ h?: string; j?: string }
/** One day: its number, its notes, what they say, everything it counts for, and what it names itself.
 *  `v` is what happened, in a few words each, and `m` who was born, died and went where, to be searched but not shown. */
export interface Day { s: number; p: string[]; html: string; e: number[]; own: number[]; v: string[]; m: string; /** The colours chosen for what happened. */ c?: string[] }
/** Something that lasted. `p` is its note, `w` is where it was, `c` its colour and `l` its row. `h` is a colour chosen for it. */
/** The colours there are for long events, as the timeline and the globe have them too. */
export const HUES = ['#f2b84b', '#7fb2ff', '#e07fc0', '#6fd3a5', '#ff8f6b', '#b79bff', '#c9d65a', '#5fd0d8'];
export interface Span { n: string; p: string; w: string[]; a: number; b?: number; c: number; l: number; h?: string }
export interface Page { eras: Era[]; ents: Entity[]; days: Day[]; spans: Span[]; calendars: Told[]; end: number; /** The world's moons, so a day can say how they look. */ moons?: Phases[]; /** Which of the entities belong to each faction, by its name. */ belongs?: Record<string, number[]> }
export interface Shift { day: number; to: string }
export interface Timeline {
  /** What the timeline's page is drawn from. The rest is for the globe. */
  page: Page;
  moves: Movement.Step[]; happened: Movement.Happening[];
  began: Map<string, number>; ceased: Map<string, number>;
  /** The places that are moved about: the day each came to stand by another place, in order. */
  shifts: Map<string, Shift[]>;
  /** Whom each thing is with, going by its last line. */
  held: Map<string, string>;
}

/** A day's text as HTML, with its links kept as the notes they lead to. */
export function html(s: string, index: Index): string {
  return s.replace(/!\[\[[^\]]*\]\]/g, '').split(BREAK).map(l => trim(l).replace(/^(#+|[-*]) +/, '')).filter(l => l && !isTags(l)).map(l => {
    let out = '', at = 0;
    for (const m of l.matchAll(/\[\[([^\]]+)\]\]/g)) {
      out += escape(l.slice(at, m.index)); at = m.index + m[0].length;
      const link = m[1]!, bar = link.indexOf('|'), label = escape(trim(bar < 0 ? last(target(link)) : link.slice(bar + 1))), to = index.find(link);
      out += to ? `<a data-p="${escape(to)}">${label}</a>` : label;
    }
    return `<p>${(out + escape(l.slice(at))).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`;
  }).join('');
}
/** A line as it reads, without its links. */
const words = (s: string, index: Index): string => plain(untagged(html(s, index)));

/** A character's or an item's own colours. */
function hued(kind: string, text: string): { h?: string; j?: string } { if (kind !== 'Characters' && kind !== 'Items') return {}; const [h, j] = [property('colour', text) ?? property('color', text), property(SECOND, text)].map(v => v?.match(/#?([0-9a-f]{6})/i)?.[1]); return h ? { h: '#' + h.toLowerCase(), ...(j ? { j: '#' + j.toLowerCase() } : {}) } : {}; }
/** The world's eras, from the events of that kind. Each lasts until the next begins. */
function eras(index: Index): Era[] {
  const all = [...index.events].flatMap(([p, e]) => e.kind === 'era' && e.start != null ? [{ name: last(p), p, a: e.start, b: e.end == null ? Infinity : e.end + 1 }] : []).sort((x, y) => x.a - y.a);
  return all.map((e, i) => ({ ...e, b: Math.min(e.b, all[i + 1]?.a ?? Infinity) })).filter(e => e.b > e.a);
}
/** The long events, each with its row and a colour that none beside it has. */
export function spans(index: Index): Span[] {
  const meets = (a: string[], b: string[]) => a.some(x => b.includes(x)), till = (s: Span) => s.b ?? Infinity;
  const out: Span[] = [...index.events].flatMap(([p, e]) => e.kind !== 'era' && e.start != null && e.start !== e.end && !(e.end! < e.start) ? [{ n: last(p), p, w: e.places, a: e.start, ...(e.end != null ? { b: e.end } : {}), c: 0, l: 0, ...(e.colour ? { h: e.colour } : {}) }] : []);
  out.sort((x, y) => x.a - y.a || (till(x) === till(y) ? 0 : till(y) - till(x)) || order(x.n, y.n));
  out.forEach((s, i) => {
    const before = out.slice(0, i), beside = before.filter(x => till(x) > s.a), same = before.filter(x => till(x) >= s.a && meets(x.w, s.w));
    while (beside.some(x => x.l === s.l)) s.l++;
    const taken = new Set([...beside, ...same].map(x => x.c)), used = (c: number) => before.filter(x => x.c === c).length;
    s.c = [0, 1, 2, 3, 4, 5, 6, 7].filter(c => !taken.has(c)).sort((x, y) => used(x) - used(y) || x - y)[0] ?? i % 8;
  });
  return out;
}
/** The colour a long event is drawn in: its own, or the one it was given. */
export const hueOf = (s: Span): string => s.h ?? HUES[s.c % HUES.length]!;

const add = <K, V>(m: Map<K, V[]>, k: K, ...v: V[]): void => { const l = m.get(k); if (l) l.push(...v); else m.set(k, v); };

export function load(index: Index): Timeline {
  const ages = eras(index), long = spans(index);
  const days = new Map<number, { paths: string[]; html: string }>(), own = new Map<number, Set<string>>(), ended = new Map<string, number>(), went = new Map<number, string[]>();
  const moves: Movement.Step[] = [], happened: Movement.Happening[] = [], began = new Map<string, number>(), ceased = new Map<string, number>(), shifts = new Map<string, Shift[]>();
  for (const [p, { n: s }] of index.days) {
    const raw = index.text(p); if (/^---\n[\s\S]*?^publish: *false *$[\s\S]*?\n---/my.test(raw)) continue;
    const b = body(raw), { story: bare, lines: events } = Movement.split(b, 'Events'), { story: rest, lines: lives } = Movement.split(bare, 'Span'), { story, lines } = Movement.split(rest);
    const there = <T>(x: T | undefined): x is T => x != null, life = lives.map(l => Movement.life(l, s, index)).filter(there);
    // Someone is born, or first appears, before they go anywhere that day, and dies after.
    const steps = [...life.filter(x => x.life !== 'dies'), ...lines.map(l => Movement.step(l, s, index)).filter(there), ...life.filter(x => x.life === 'dies')];
    const news = told(s, index), begun = html(news.map(x => x.line).join('\n'), index), h = (html(story, index) || (begun ? '' : html(Movement.words(steps).join('\n'), index))) + begun, said = went.get(s) ?? []; went.set(s, said);
    moves.push(...steps.filter(x => x.place || x.with));
    happened.push(...events.map(l => Movement.happening(l, s, index)).filter(there));
    // Something with its own note can be over in a day too.
    if (!days.has(s)) for (const [x, e] of index.events) if (e.start === s && e.end === s) { happened.push({ day: s, title: `[[${x}|${last(x)}]]`, place: e.places.find(w => index.isPlace(w)) ?? '', ...(e.colour ? { colour: e.colour } : {}) }); (own.get(s) ?? own.set(s, new Set()).get(s)!).add(x); }
    said.push(...Movement.words(steps));
    for (const l of lives) { const x = Movement.shift(l, index); if (x) { add(shifts, x.path, { day: s, to: x.to }); said.push(`[[${last(x.path)}]] moves to [[${last(x.to)}]].`); } }
    for (const l of lives) { const x = Movement.placeDay(l, index); if (x) { (x.begins ? began : ceased).set(x.path, s); said.push(`[[${last(x.path)}]] ${x.begins ? 'begins' : 'ends'}.`); } }
    const day = days.get(s) ?? { paths: [], html: '' }; days.set(s, day); day.paths.push(p);
    for (const m of b.matchAll(/\bEnd \[\[([^\]]+)\]\]/g)) { const c = index.find(m[1]!); if (c) ended.set(c, s); }
    // A day with a note in each calendar may tell the same thing in both.
    const was = new Set(day.html.split('</p>').map(untagged)), fresh = h.split('</p>').filter(Boolean).filter(x => !was.has(untagged(x))).map(x => x + '</p>').join('');
    day.html += h ? fresh : day.html ? '' : '<p>Nothing written yet.</p>';
    const mine = own.get(s) ?? new Set<string>(); own.set(s, mine);
    for (const x of [...index.linked(b), ...news.flatMap(n => n.paths), ...tags(b).map(t => t.toLowerCase())]) mine.add(x);
  }
  if (!days.size) throw new Problem("No days were found in the vault. Make one with New day.");
  const over = [...days.keys(), ...ages.map(e => e.b - 1).filter(isFinite), ...ages.map(e => e.a), ...long.flatMap(s => [s.a, s.b ?? s.a])], end = over.reduce((a, b) => Math.max(a, b)) + 1; for (const e of ages) e.b = Math.min(e.b, end);
  const all = new Map([...own].map(([s, o]) => [s, new Set([...o, ...[...o].flatMap(p => index.around(p))])])), sorted = [...days.keys()].sort((a, b) => a - b);

  // Campaign days: those that name it, those its note names, and those from its first day to its last that involve its player characters.
  for (const p of index.campaigns) {
    const t = index.text(p).split('## Sessions')[0]!;
    const mine = new Set([...sorted.filter(s => own.get(s)!.has(p)), ...links(t).map(l => index.dayOf(l)).filter((s): s is number => s != null && days.has(s))]);
    if (!index.isOneShot(p) && mine.size) {
      const start = Math.min(...mine), list = t.match(/#+ *Player Characters([\s\S]*?)(?:\n#|$)/)?.[1] ?? '', party = [...index.linked(list)].filter(x => index.isCharacter(x)), stop = ended.get(p);
      let at = start;
      for (const s of sorted) {
        if (s <= start) continue;
        if (stop != null ? s > stop : s - at > 10 * yearLength()) break;   // with no end, it is still being played, or its end was never written down
        if (party.some(x => all.get(s)!.has(x))) mine.add(s);
        if (mine.has(s)) at = s;
      }
    }
    for (const s of mine) all.get(s)!.add(p);
  }

  const ents = [...new Set([...all.values()].flatMap(x => [...x]))].sort((a, b) => order(last(a).toLowerCase(), last(b).toLowerCase()) || order(a, b)), at = new Map(ents.map((p, i) => [p, i]));
  const inOrder = <T extends { day: number }>(l: T[]) => l.sort((a, b) => a.day - b.day);
  const who = (i: number) => index.isCharacter(ents[i]!) ? 0 : 1;
  const hues = (s: number): { c?: string[] } => { const c = [...new Set(happened.flatMap(h => h.day === s && h.colour ? [h.colour] : []))]; return c.length ? { c } : {}; };
  const page: Page = {
    eras: ages, spans: long, calendars: toldCalendars(), end,
    ents: ents.map(p => {
      const q = p.split('/'), k = index.kindOf(p)!, n = q[q.length - 1]!;
      return k === 'Tags' ? { n: p, k, w: '' } : { n, k, ...hued(k, index.text(p)), w: k === 'Campaigns' && index.isOneShot(p) !== /^One/.test(n) ? index.isOneShot(p) ? 'One shot' : 'Campaign' : k === 'Places' ? last(index.around(p).at(-1) ?? '') : '' };
    }),
    days: sorted.map(s => ({
      s, p: days.get(s)!.paths, html: days.get(s)!.html, e: [...all.get(s)!].map(p => at.get(p)!).sort((a, b) => a - b),
      own: [...all.get(s)!].filter(p => own.get(s)!.has(p) || index.kindOf(p) === 'Campaigns').map(p => at.get(p)!).sort((a, b) => who(a) - who(b) || a - b),
      v: happened.filter(h => h.day === s).map(h => words(h.title, index)), m: words(went.get(s)!.join(' '), index), ...hues(s),
    })),
  };
  const belongs = Object.fromEntries([...membersOf(index)].map(([f, l]) => [f, l.flatMap(p => at.get(p) ?? [])] as const).filter(x => x[1].length)); if (Object.keys(belongs).length) page.belongs = belongs;
  for (const l of shifts.values()) inOrder(l);
  const held = new Map<string, string>(); for (const m of inOrder(moves)) if (m.with) held.set(m.whom, m.with); else held.delete(m.whom);
  return { page, held, moves: Movement.together(moves), happened: inOrder(happened), began, ceased, shifts };
}
