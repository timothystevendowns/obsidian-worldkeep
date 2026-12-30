// The world as a globe: the places pinned on it, what happened there, and everyone's way through it.
import { Told, WorldDate, calendars, numberOf, toldCalendars } from './calendar';
import { Index, Problem, body, escape, last, order, plain, property, untagged } from './index';
import { WEB } from './assets';
import { innerOf } from './atlas';
import { membersOf } from './belong';
import { kinds, look, orderOf, pinned, styled } from './kinds';
import type { Layer } from './layers';
import { SECOND } from './characters';
import * as Movement from './movement';
import { natural } from './note';
import { Pin as Filed, Placed, everywhere, placed } from './pins';
import { Ground, Setup, Travel, ground, readSetup } from './setup';
import { Timeline, html } from './timeline';

/** A name on the globe. `k`: 0 a land or ocean, 1 a city, 2 a region, 3 a town, 4 anything smaller, 5 a small island. `c` is what it is, for its colour.
 *  `t` is a region's own shade, `s` and `e` the days it began and ended, and `r` is for ruins. */
export interface Pin { n: string; p?: string; k: number; /** Where its type comes among the types of places. */ o?: number; u: number; v: number; c?: string; t?: string; s?: number; e?: number; r?: boolean; /** It has a map of its own, this many km from side to side. */ m?: number; /** What its type says of a name without a pin: a colour, and a size from 1 to 4. */ hue?: string; size?: number }
export interface Spot { n: string; p?: string; u: number; v: number }
/** A journey; `m` if by magic. It lasts from day `s` to day `e`, and `w` is who made it. */
export interface Trip { a: Spot; b: Spot; m: boolean; s: number; e: number; w?: string[] }
/** Something that happened. `t` is its date, `y` its year, `e` its era, `p` the day's note, `h` what it says, `d` its day, `i` the event that tells of a stop, and `n` its own name. */
export interface Happened { t: string; y: string; e: string; p: string; h: string; at: Spot[]; go: Trip[]; d: number; i?: number; n?: string; /** Its own colour. */ c?: string; /** From which day whoever stopped here is somewhere that isn't on this map. */ x?: number }
export interface Long { n: string; p: string; t: string; a: number; b?: number; c: number; h?: string; l: number; at: { n: string; u: number; v: number; r: number }[] }
export interface Closer { b: number[]; ban: number[][] }
export interface Globe {
  /** Where the types with pins come among the types of places. */ pinned?: number[];
  /** `cap` is what the map leaves out round each pole, in degrees. A flat world has `flat`, and `sea` is a colour for its ocean. */
  cap: number; radius: number; travel: Travel[]; name?: string; /** What the world's note is called, which is left out of where a place is. */ whole?: string; calendars: Told[]; flat?: true; sea?: string; clouds?: false;
  /** Whether it is one place's own map, where every pin shows from the start. */ inner?: boolean;
  /** Sorts of places the map doesn't know by itself: `c` is what its pins say, `n` its name, `i` its icon and `h` its colour. */ kinds?: { c: string; n: string; i: string; h?: string }[];
  maps: Closer[]; pictures: string[]; /** Which of the pictures shows where the land is. */ land?: number; regions: number[]; pins: Pin[]; layers: Layer[];
  events: Happened[]; happened: Happened[]; turns: Happened[]; spans: Long[];
  paths: Record<string, Happened[]>; colours: Record<string, string>; /** What some of them blend into. */ seconds?: Record<string, string>; /** Those followed that are things, not people. */ items?: string[]; campaigns: { n: string; w: string[] }[]; /** The factions of those who can be followed, with their members. */ factions?: { n: string; w: string[] }[];
}

/** "The Rend (Fort)" is The Rend on a map. */
export const nameOf = (path: string): string => last(path).replace(/ \([^)]*\)$/, '').replace(/[\u2028\u2029\u00a0]/g, ' ');
/** What sort of place a note says it is about. */
export const typeOf = (text: string): string => (property('type', text) ?? '').replace(/["']/g, '').trim().toLowerCase();
/** Whether a place is only what is left of another: "The Ruins of Brunvik", or a note that says so first. */
const ruined = (name: string, text: string): boolean => /\b(Ruins?|Husk)\b/.test(name) || body(text).replace(/^(!\[\[[^\]]*\]\]\s*)+/, '').startsWith('What is left of ');
/** The `colour: "#7166cb"` in a note's properties, by which its journeys are drawn. */
const colourOf = (note: string): string | undefined => { const m = note.match(/^---\n[\s\S]*?\n---/)?.[0].match(/^colou?r: *["']?#?([0-9a-fA-F]{6})["']? *$/m); return m ? '#' + m[1]!.toLowerCase() : undefined; };

const spotOf = (p: Pin): Spot => ({ n: p.n, p: p.p, u: p.u, v: p.v });
const same = (a: Spot, b: Spot): boolean => a.n === b.n && a.p === b.p && a.u === b.u && a.v === b.v;
/** The first of a list for which `f` is least. */
function least<T>(l: T[], f: (x: T) => number): T | undefined { let best: T | undefined, low = Infinity; for (const x of l) { const n = f(x); if (n < low) { low = n; best = x; } } return best; }
function groups<T, K>(l: T[], key: (x: T) => K): Map<K, T[]> { const m = new Map<K, T[]>(); for (const x of l) { const k = key(x), g = m.get(k); if (g) g.push(x); else m.set(k, [x]); } return m; }

/** The pins as the globe shows them, before their colours and days. */
function pinsOf(filed: Placed[], index: Index, inner?: string): Pin[] {
  return filed.map(g => {
    const ocean = g.name.endsWith(' Ocean'), land = g.sort === 'land';
    if (g.path == null) {
      const sea = ocean || g.name.endsWith(' Sea'), region = g.sort === 'region', wild = g.name.includes('Mountain') ? 'mountain' : g.name.includes('Forest') ? 'forest' : undefined;
      return land ? { n: g.name, k: 0, u: g.u, v: g.v, c: ocean ? 'sea' : undefined, ...styled(ocean ? 'sea' : 'region') } : { n: g.name, k: region || sea ? 2 : 4, o: orderOf(sea ? 'sea' : region ? 'region' : 'place'), u: g.u, v: g.v, c: sea ? 'sea' : region ? wild : 'town', ...(sea || region ? styled(sea ? 'sea' : wild === 'mountain' ? 'mountains' : wild ?? 'region') : {}) };
    }
    const text = index.text(g.path); let [k, c] = look(typeOf(text));
    if (land) { k = 0; c = ocean || c === 'sea' ? 'sea' : undefined; } else if (k === 2 && g.sort === 'close') k = 5;
    return { n: g.name, p: g.path, k, o: orderOf(typeOf(text)), u: g.u, v: g.v, c, r: ruined(g.name, text) || undefined, ...styled(typeOf(text)), ...(g.path !== inner && innerOf(g.path, index) ? { m: innerOf(g.path, index)!.km } : {}) };
  });
}

/** The days between which each pin is there, as the timeline says. */
function dated(pins: Pin[], line: Timeline, { far }: Ground): void {
  for (const p of pins) {
    if (p.p == null) continue;
    // A spot where something happened has its day in its name, and is there on that day only, unless the timeline ends it later.
    const day = p.c === 'event' ? nameOf(p.p).match(/^\d+-\d+-\d+(?= )/)?.[0] : undefined, on = day ? numberOf(day) : undefined;
    p.s = line.began.get(p.p) ?? on; p.e = line.ceased.get(p.p) ?? on;
  }
  // A place that is moved about has a pin for each spot it stands in. The one nearest where it goes shows from that day until it goes on, and one it never goes to is where it stood at first.
  for (const [path, some] of line.shifts) {
    const own = pins.filter(p => p.p === path), used = new Set<Pin>();
    some.forEach((x, i) => {
      const to = pins.find(p => p.p === x.to || p.p == null && p.n === nameOf(x.to)), k = to && least(own.filter(p => !used.has(p)), p => far(p, to));
      if (!k) return;
      used.add(k); k.s = x.day; k.e = i + 1 < some.length ? some[i + 1]!.day : line.ceased.get(path);
    });
    for (const p of own) if (!used.has(p)) { p.s = line.began.get(path); p.e = some[0]!.day; }
  }
}

/** When places and ages begin and end, on days that have no event of their own to say so. */
function turns(line: Timeline, events: Happened[], happened: Happened[], pins: Pin[]): Happened[] {
  const had = new Set(happened.map(h => Math.floor(h.d))), days = new Map(line.page.days.map(d => [d.s, d])), out: Happened[] = [], seen = new Set<string>();
  const add = (s: number, n: string, p: string, at: Spot[]) => {
    if (had.has(s) || !at.length || seen.has(`${s} ${n}`)) return;
    seen.add(`${s} ${n}`);
    const date = WorldDate.of(s), day = days.get(s);
    out.push({ t: date.title, y: date.when, e: eraOf(line, s), p: day?.p[0] ?? p, h: day?.html ?? '', at, go: [], d: lastOn(events, s), n });
  };
  for (const [path, some] of line.shifts) for (const x of some) { const p = pins.find(p => p.p === path && p.s === x.day); if (p) add(x.day, `${p.n} moves to ${nameOf(x.to)}`, path, [spotOf(p)]); }
  for (const p of pins) {
    if (p.p == null || line.shifts.has(p.p)) continue;
    if (p.c === 'event') { if (p.s != null) add(p.s, Movement.undated(p.n).split('|').pop()!, p.p, [spotOf(p)]); continue; }
    if (p.s != null) add(p.s, `${p.n} begins`, p.p, [spotOf(p)]);
    if (p.e != null) add(p.e, `${p.n} ends`, p.p, [spotOf(p)]);
  }
  for (const s of line.page.spans) {
    const at = s.w.map(w => pins.find(p => p.p === w || p.p == null && p.n === nameOf(w))).filter((p): p is Pin => !!p).map(spotOf);
    add(s.a, `${s.n} begins`, s.p, at);
    if (s.b != null) add(s.b, `${s.n} ends`, s.p, at);
  }
  // The days one can go to begin and end with the calendar's own, also where nothing on the map happened then. A map on which nothing ever happened has all of them.
  const { days: all } = line.page, some = [...happened, ...out], put = (d: typeof all[number]) => { const date = WorldDate.of(d.s); out.push({ t: date.title, y: date.when, e: eraOf(line, d.s), p: d.p[0]!, h: d.html, at: [], go: [], d: d.s, n: '' }); };
  if (!some.length) all.forEach(put); else { const from = Math.min(...some.map(h => Math.floor(h.d))), to = Math.max(...some.map(h => Math.floor(h.d))), a = all[0], b = all[all.length - 1]; if (a && a.s < from) put(a); if (b && b.s > to) put(b); }
  return out.sort((a, b) => a.d - b.d || order(a.n!, b.n!));
}
const eraOf = (line: Timeline, s: number): string => { let n = ''; for (const e of line.page.eras) if (e.a <= s && s < e.b) n = e.name; return n; };
/** The moment of the last event of a day, or else the day itself. */
const lastOn = (events: Happened[], s: number): number => { for (let i = events.length - 1; i >= 0; i--) if (Math.floor(events[i]!.d) === s) return events[i]!.d; return s; };

/** Everything that happened, and each character's own way through it. */
function told(line: Timeline, pins: Pin[], index: Index, { far, radius }: Ground, elsewhere?: Set<string>): { events: Happened[]; paths: Record<string, Happened[]>; happened: Happened[] } {
  const { moves, shifts } = line, linked = new Map<string, Pin>(), named = new Map<string, Pin>();
  for (const p of pins) { if (p.p != null) { if (!linked.has(p.p)) linked.set(p.p, p); } else if (!named.has(p.n.toLowerCase())) named.set(p.n.toLowerCase(), p); }
  const ofNote = groups(pins.filter(p => p.p != null), p => p.p!);
  // One that is moved about is where it stands at the end of that day.
  let today = -Infinity;
  const stood = (path: string, day: number): Pin[] => shifts.has(path) ? (ofNote.get(path) ?? []).filter(p => (p.s ?? -Infinity) <= day && day <= (p.e ?? Infinity)).sort((a, b) => { const x = a.s ?? -Infinity, y = b.s ?? -Infinity; return x < y ? -1 : x > y ? 1 : 0; }) : [];
  const pin = (path: string): Pin | undefined => stood(path, today).pop() ?? linked.get(path) ?? named.get(nameOf(path).toLowerCase());
  const outside = (path: string): Pin | undefined => { for (const p of [...index.around(path)].reverse()) { const x = pin(p); if (x) return x; if (elsewhere?.has(p)) return undefined; } return undefined; };
  // A palace that was moved to another land is pinned in both, and counts as being in its own.
  for (const [path, some] of ofNote) {
    const home = some.length > 1 ? outside(path) : undefined, now = linked.get(path);
    if (home && now && far(now, home) > 0.56 * radius) linked.set(path, least(some, p => far(p, home))!);
  }
  // A place with no pin counts as the nearest one round it that has.
  // On the map of one place, what is pinned on another map is off this one.
  const spot = (path: string): Spot | undefined => { const p = pin(path) ?? (elsewhere?.has(path) ? undefined : outside(path)); return p && spotOf(p); };
  // A place pinned twice is the one nearest the journey's other end.
  const ends = (a: Spot, b: Spot): [Spot, Spot] => {
    const all = (s: Spot) => s.p != null && !shifts.has(s.p) ? ofNote.get(s.p)?.map(spotOf) ?? [s] : [s], m = all(b);
    return least(all(a).flatMap(x => m.map(y => [x, y] as [Spot, Spot])), ([x, y]) => far(x, y)) ?? [a, b];
  };
  const events: Happened[] = [], happened: Happened[] = [], tells = moves.map(() => -1), trips = Movement.journeys(moves), other = new Map(trips.flatMap(j => [[j.from, j.to], [j.to, j.from]] as [number, number][]));
  const byDay = groups(moves.map((_, k) => k), k => moves[k]!.day), saidOn = groups(line.happened, h => h.day);
  /** Where the traveller of a step is. On the day a place is moved they may go with it, by a journey from it to itself: until then they are at the old spot, and from then on at the new one. */
  const at = (k: number): Spot | undefined => {
    const m = moves[k]!; today = m.day;
    const two = stood(m.place, m.day).slice(-2).map(spotOf);
    if (two.length !== 2) return spot(m.place);
    const l = byDay.get(m.day)!.find(l => { const x = moves[l]!, o = other.get(l); return x.whom === m.whom && x.leaves && x.place === m.place && o != null && moves[o]!.place === m.place; });
    if (l != null) return k <= l ? two[0] : two[1];
    const o = other.get(k), end = o != null ? spot(moves[o]!.place) : undefined;
    return !end || far(two[0]!, end) >= far(two[1]!, end) ? two[1] : two[0];
  };
  const text = (s: string): string => plain(untagged(s));
  for (const d of line.page.days) {
    today = d.s;
    const date = WorldDate.of(d.s), first = events.length, era = eraOf(line, d.s);
    const make = (h: string, at: Spot[]): Happened => ({ t: date.title, y: date.when, e: era, p: d.p[0]!, h, at, go: [], d: d.s });
    const places = (h: string): string[] => [...h.matchAll(/data-p="([^"]*)"/g)].map(m => plain(m[1]!)).filter(p => index.isPlace(p));
    const spots = (paths: string[]): Spot[] => { const l: Spot[] = []; for (const p of paths) { const s = spot(p); if (s && !l.some(x => same(x, s))) l.push(s); } return l; };
    // The lines that begin or end something long go with whatever else happened that day.
    const mine = line.page.spans.flatMap(s => [...(s.a === d.s ? [`begin ${s.n}${s.w.length ? ' in ' : ''}`] : []), ...(s.b === d.s ? [`end ${s.n}${s.w.length ? ' in ' : ''}`] : [])]).map(s => s.toLowerCase());
    const isMark = (s: string): boolean => { if (!mine.length) return false; const t = text(s).toLowerCase(); return mine.some(m => t.startsWith(m)); };
    const parts = d.html.split('</p>'), marks = parts.filter(isMark);
    for (const part of parts) {
      if (isMark(part)) continue;
      // A land is left out when a place in it is named too.
      const paths = places(part), outer = new Set(paths.flatMap(p => index.around(p))), where = spots(paths.filter(p => !outer.has(p)));
      if (where.length) events.push(make(part + '</p>', where));
    }
    if (marks.length) {
      const h = marks.map(m => m + '</p>').join('');
      if (events.length > first) events[events.length - 1]!.h += h; else { const where = spots(places(h)); if (where.length) events.push(make(h, where)); }
    }
    // Which event tells of each step: the one that names both the traveller and the places, or else the nearest to it. One that none tells of makes an event of its own.
    const names = (i: number, path: string): boolean => events[i]!.h.includes(`data-p="${escape(path)}"`);
    const isAt = (i: number, path: string): boolean => { if (names(i, path)) return true; const s = spot(path); return !!s && events[i]!.at.some(x => same(x, s)); };
    const since = new Map<string, number>(), alone: number[] = [];
    for (const k of byDay.get(d.s) ?? []) {
      const m = moves[k]!, o = other.get(k), end = o != null ? moves[o]!.place : undefined; let best = -1, most = 2;
      for (let i = since.get(m.whom) ?? first; i < events.length; i++) {
        const n = (names(i, m.whom) ? 4 : 0) + (isAt(i, m.place) ? 3 : 0) + (end != null && isAt(i, end) ? 2 : 0);
        if (n > most) { most = n; best = i; }
      }
      if (best < 0) alone.push(k); else { tells[k] = best; since.set(m.whom, best); }
    }
    const alike = (a: Movement.Step, b: Movement.Step) => a.leaves === b.leaves && a.place === b.place && a.way === b.way && a.life === b.life;
    for (const k of alone) {
      const p = at(k); if (!p) continue;
      const l = alone.find(l => tells[l]! >= 0 && alike(moves[l]!, moves[k]!));
      if (l != null) { tells[k] = tells[l]!; continue; }
      tells[k] = events.length;
      events.push(make(html(Movement.words(alone.map(l => moves[l]!).filter(m => alike(m, moves[k]!))).join('\n'), index), [p]));
    }
    for (let i = first; i < events.length; i++) events[i]!.d += (i - first) / (events.length - first);
    // Each thing in the day's Events section has the paragraph that tells of it, by its place and words, or the whole day if none does.
    const said = (s: string): Set<string> => new Set(text(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => [...w].length > 3));
    const paragraphs = parts.filter(p => p && !isMark(p)).map(p => p + '</p>');
    for (const w of saidOn.get(d.s) ?? []) {
      const title = html(w.title, index), own = said(title), here = w.place ? spot(w.place) : undefined; let best = '', most = 0;
      for (const p of paragraphs) {
        const n = [...said(p)].filter(x => own.has(x)).length + (w.place && p.includes(`data-p="${escape(w.place)}"`) ? 2.5 : 0);
        if (n > most) { most = n; best = p; }
      }
      const story = best || paragraphs.join(''), k = events.findIndex((e, i) => i >= first && e.h.startsWith(story)), where = here ? [here] : k >= 0 ? events[k]!.at.slice() : undefined;
      if (where) happened.push({ ...make(story, where), d: k >= 0 ? events[k]!.d : d.s, n: text(title), ...(w.colour ? { c: w.colour } : {}) });
    }
  }
  for (let k = moves.length - 1; k >= 0; k--) {
    if (!shifts.has(moves[k]!.place) || tells[k]! < 0) continue;
    const p = at(k), l = events[tells[k]!]!.at;
    if (p) l.forEach((s, i) => { if (s.p === p.p) l[i] = p; });
  }
  // Those who travel together make one journey. One by magic is shown where they come out.
  const party = groups(trips, j => { const a = moves[j.from]!, b = moves[j.to]!; return JSON.stringify([a.day, b.day, a.place, b.place, a.way === 'teleport' || b.way === 'teleport' ? 'teleport' : a.way]); });
  const round = (x: number): number => Math.round(x * 1000) / 1000;
  for (const some of party.values()) {
    const j = some.find(j => tells[j.from]! >= 0 && tells[j.to]! >= 0), x = j && at(j.from), y = j && at(j.to);
    if (!j || !x || !y || same(x, y)) continue;
    const [a, b] = ends(x, y), w = [...new Set(some.map(j => moves[j.from]!.whom))].sort(order), i = events[tells[j.from]!]!, k = events[tells[j.to]!]!;
    if (moves[j.from]!.way === 'teleport' || moves[j.to]!.way === 'teleport') k.go.push({ a, b, m: true, s: k.d, e: k.d, w });
    else i.go.push({ a, b, m: false, s: round(i.d), e: round(Math.max(k.d, i.d + 0.3)), w });
  }
  for (const e of events) for (const t of e.go) for (const s of [t.a, t.b]) e.at.forEach((x, k) => { if (x.p != null && x.p === s.p) e.at[k] = s; });

  // One character's own way: a stop wherever they arrive or leave, or both on one day, drawn from their steps alone.
  type Slot = [number, number];
  const less = (a: Slot, b: Slot): boolean => a[0] < b[0] || a[0] === b[0] && a[1] < b[1];
  const walks: { who: string; mine: number[]; stops: Happened[]; stop: Map<number, number>; slots: Slot[] }[] = [];
  for (const [who, mine] of groups(moves.map((_, k) => k), k => moves[k]!.whom)) {
    if (!index.isCharacter(who) && !index.isItem(who)) continue;
    const stops: Happened[] = [], stop = new Map<number, number>(), slots: Slot[] = []; let before: number | undefined;
    for (const k of mine) {
      const m = moves[k]!;
      // A traveller back in time is already about when they are born, and is the one to follow.
      if ((m.life === 'born' || m.life === 'appears') && k !== mine[0]) continue;
      const p = at(k); if (!p && elsewhere && m.place && stops.length) { const s = stops[stops.length - 1]!; s.x ??= before != null && moves[before]!.leaves ? s.d : m.day; }
      if (!p || tells[k]! < 0) { before = undefined; continue; }
      const h = html(Movement.words([m]).join(''), index), l = before != null ? moves[before]! : undefined;
      if ((m.leaves || m.life === 'dies') && l && !l.leaves && l.place === m.place && l.day === m.day) stops[stops.length - 1]!.h += h;
      else {
        const e = events[tells[k]!]!;
        stops.push({ t: e.t, y: e.y, e: e.e, p: e.p, h, at: [p], go: [], d: m.day, i: tells[k]! });
        // Where each stop comes in its day: by the event that tells of it, leaving before arriving.
        slots.push([tells[k]!, m.leaves ? 0 : 1]);
      }
      stop.set(k, stops.length - 1); before = k;
    }
    walks.push({ who, mine, stops, stop, slots });
  }
  // Those who make a journey together leave at one moment and arrive at one, and nobody's stop comes before their own stop before it.
  const together = new Map<string, { slots: Slot[]; stop: number }[]>();
  for (const w of walks) for (const k of w.mine) {
    const l = moves[k]!.leaves ? undefined : other.get(k), from = l != null ? w.stop.get(l) : undefined, to = w.stop.get(k);
    if (l == null || from == null || to == null || from === to) continue;
    const a = moves[l]!, b = moves[k]!, way = `${a.day} ${b.day} ${a.place} > ${b.place} ${a.way} ${b.way}`;
    for (const [n, stop] of [['from ' + way, from], ['to ' + way, to]] as [string, number][]) { const g = together.get(n) ?? []; together.set(n, g); g.push({ slots: w.slots, stop }); }
  }
  for (let n = 0, moved = true; n < 60 && moved; n++) {
    moved = false;
    for (const w of walks) for (let i = 1; i < w.stops.length; i++) {
      const a = w.slots[i - 1]!;
      if (w.stops[i]!.d === w.stops[i - 1]!.d && !less(a, w.slots[i]!)) { w.slots[i] = [a[0], a[1] + 1]; moved = true; }
    }
    for (const g of together.values()) {
      if (g.length < 2) continue;
      const top = g.map(x => x.slots[x.stop]!).reduce((a, b) => less(a, b) ? b : a);
      for (const x of g) { const s = x.slots[x.stop]!; if (s[0] !== top[0] || s[1] !== top[1]) { x.slots[x.stop] = top; moved = true; } }
    }
  }
  // The stops of one day share it out between them, the same for everyone, so that those who travel together stay together.
  const shares = new Map<number, Map<string, Slot>>();
  for (const w of walks) w.stops.forEach((s, i) => { const m = shares.get(s.d) ?? new Map<string, Slot>(); shares.set(s.d, m); m.set(String(w.slots[i]), w.slots[i]!); });
  const share = new Map([...shares].map(([d, m]) => { const l = [...m.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]); return [d, new Map(l.map((s, i) => [String(s), i / l.length]))]; }));
  const paths: Record<string, Happened[]> = {};
  for (const { who, mine, stops, stop, slots } of walks) {
    stops.forEach((s, i) => { s.d += share.get(s.d)!.get(String(slots[i]))!; });
    for (const k of mine) {
      const l = moves[k]!.leaves ? undefined : other.get(k), from = l != null ? stop.get(l) : undefined, to = stop.get(k);
      if (l == null || from == null || to == null || from === to) continue;
      const x = stops[from]!, y = stops[to]!, [a, b] = ends(x.at[0]!, y.at[0]!), m = moves[l]!.way === 'teleport' || moves[k]!.way === 'teleport';
      if (same(a, b)) continue;
      x.at = [a]; y.at = [b];
      (m ? y : x).go.push({ a, b, m, s: m ? y.d : x.d, e: y.d, w: [who] });
    }
    if (stops.length) paths[who] = stops;
  }
  return { events, paths, happened };
}

/** The lands each long thing glows over: as far round as the places pinned in a land reach. */
function long(line: Timeline, events: Happened[], pins: Pin[], on: Ground): Long[] {
  const round = (x: number): number => Math.round(x * 1e5) / 1e5;
  const land = (path: string) => {
    const home = pins.find(p => p.p === path || p.p == null && p.k === 0 && p.n === nameOf(path)); if (!home) return undefined;
    const q = path.split('/'), folder = q.length > 1 && q[q.length - 2] === q[q.length - 1] ? path.slice(0, -q[q.length - 1]!.length) : undefined, b = on.at(home);
    // Only what lies near: a land's folder can hold an island far away.
    const near = [b, ...(folder ? pins.filter(p => p.p?.startsWith(folder) && p.p !== path).map(on.at).filter(x => on.apart(x, b) < 0.5) : [])];
    const mid = on.middle(near), reach = Math.max(...near.map(x => on.apart(x, mid))), { u, v } = on.back(mid);
    return { n: home.n, u: round(u), v: round(v), r: round(Math.min(0.32, Math.max(home.k === 0 ? 0.17 : 0.07, reach * 1.15))) };
  };
  const year = (s: number): string => { const d = WorldDate.of(s); return `${calendars()[d.cal]!.year.toLowerCase()} ${d.year}`; };
  return line.page.spans.flatMap(s => {
    const at = s.w.map(land).filter((x): x is NonNullable<typeof x> => !!x);
    return at.length ? [{ n: s.n, p: s.p, t: `From ${year(s.a)}${s.b != null ? ` to ${year(s.b)}` : ', and still going on'}`, a: lastOn(events, s.a), b: s.b != null ? lastOn(events, s.b) : undefined, c: s.c, ...(s.h ? { h: s.h } : {}), l: s.l, at }] : [];
  });
}

function campaigns(index: Index, paths: Record<string, Happened[]>): { n: string; w: string[] }[] {
  return index.campaigns.filter(p => !index.isOneShot(p)).flatMap(p => {
    const m = nameOf(p).match(/^(?:Campaign \d+ - )?(.+)$/); if (!m) return [];
    const lists = [...index.text(p).matchAll(/(?:^|\n)#+ *(?:Player Characters|Prominent NPCs) *\n([\s\S]*?)(?=\n#|$)/g)].map(m => m[1]!).join('\n'), w = [...index.linked(lists)].filter(x => paths[x]).sort(order);
    return w.length ? [{ n: m[1]!, w }] : [];
  });
}

const some = <T>(l: T[]): T[] | undefined => l.length ? l : undefined;
/** The map the globe is made from, the one with the regions' colours, and the picture made of each. `inner` says it is one place's own map. */
export interface Sources { flat: boolean; inner: boolean; world?: { map: string; picture: string }; regions?: { map: string; picture: string }; /** Where the land is, which only matters to a sea with a colour of its own. */ land?: string }
export function sources(setup: Setup, inner = ''): Sources {
  const picture = (n: string) => `${WEB}Image - Globe - ${n}`, flat = setup.shape === 'flat';
  if (!setup.map) return { flat, inner: !!inner };
  const name = inner ? `Place ${inner}` : 'World'; return { flat, inner: !!inner, world: { map: setup.map, picture: picture(`${name}.jpg`) }, ...(setup.regions ? { regions: { map: setup.regions, picture: picture(`${name} Regions.png`) } } : {}), ...(setup.ocean ? { land: picture(`${name} Land.png`) } : {}) };
}

/** `inner` is the place whose own map it is, if it isn't the world's. `shade` gives each region's name the colour of its land. Without a timeline that can be read, the globe just has no events. */
export function load(index: Index, filed: Filed[], line: Timeline | undefined, layers: Layer[], shade: (pins: Pin[]) => void, setup: Setup = readSetup(undefined, index.files), tall?: number, inner?: string): Globe {
  const from = sources(setup, inner && nameOf(inner)), on = ground(setup, tall), pins = pinsOf(placed(filed, index, inner), index, inner);
  const regions = from.regions ? [-1] : [], pictures = [from.world, from.regions].flatMap(x => x ? [x.picture] : []).concat(from.land ?? []), elsewhere = inner ? new Set(everywhere(filed, index).flatMap(p => p.path != null && p.on !== inner ? [p.path] : [])) : undefined;
  shade(pins);
  if (line) dated(pins, line, on);
  const { events, paths, happened } = line ? told(line, pins, index, on, elsewhere) : { events: [], paths: {}, happened: [] };
  const colours: Record<string, string> = {}, seconds: Record<string, string> = {};
  for (const w of new Set([...events.flatMap(e => e.go.flatMap(t => t.w ?? [])), ...Object.keys(paths)])) { const c = colourOf(index.text(w)); if (c) colours[w] = c; const d = property(SECOND, index.text(w))?.match(/#([0-9a-f]{6})/i)?.[0]; if (c && d) seconds[w] = d.toLowerCase(); }
  return {
    pinned: pinned(), cap: on.cap, radius: on.radius, travel: setup.travel, name: setup.name || undefined, ...(index.world ? { whole: last(index.world) } : {}), calendars: toldCalendars(), flat: on.flat || undefined, ...(inner ? { inner: true, ...(index.isWorld(inner) ? { apart: true } : {}) } : {}), sea: setup.ocean, clouds: setup.clouds ? undefined : false, kinds: some(kinds().filter(k => pins.some(p => p.c === k.c))), maps: [], pictures, ...(from.land ? { land: pictures.length - 1 } : {}), regions, pins, layers, events, happened, paths, colours, seconds, items: Object.keys(paths).filter(p => index.isItem(p)),
    turns: line ? turns(line, events, happened, pins) : [], spans: line ? long(line, events, pins, on) : [], campaigns: campaigns(index, paths), factions: some([...membersOf(index)].map(([n, l]) => ({ n, w: l.filter(x => paths[x]).sort(order) })).filter(f => f.w.length).sort((a, b) => natural(a.n, b.n))),
  };
}
