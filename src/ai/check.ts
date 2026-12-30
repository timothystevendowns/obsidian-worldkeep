// What Worldkeep would skip without a word: lines it can't read, links to nothing, journeys without an end.
import { calendars, WorldDate } from '../world/calendar';
import { Index, body, last, links, property, target } from '../world/index';
import * as Movement from '../world/movement';
import { Pin, everywhere } from '../world/pins';

const lost = (line: string, index: Index): string[] => links(line).filter(l => !index.find(l)).map(l => `there is no note called “${target(l)}”`);
/** What is wrong with one day's note. */
export function dayWrong(path: string, index: Index): string[] {
  const d = index.days.get(path), out: string[] = []; if (!d) return out; const text = body(index.text(path));
  for (const [head, reads, how] of [
    ['Events', (l: string) => Movement.happening(l, d.n, index), 'an event is “- What happened | [[Place]]”, and what follows the | has to be a place'],
    ['Span', (l: string) => Movement.life(l, d.n, index) ?? Movement.placeDay(l, index) ?? Movement.shift(l, index), 'write “- [[Someone]] is born in [[Place]]”, “dies in” or “appears in”, or “- [[Place]] begins” or “ends”'],
    ['Movement', (l: string) => Movement.step(l, d.n, index), 'write “- [[Someone]] leaves [[Place]] | horse” or “arrives”, with foot, horse, boat, air or teleport'],
  ] as const) for (const l of Movement.split(text, head).lines) if (!reads(l)) out.push(`${path}: “${l}” under ${head} is skipped: ${lost(l, index).join(' and ') || how}.`);
  return out;
}
/** What is wrong with a note, by what it says it is. */
export function noteWrong(path: string, index: Index): string[] {
  const text = index.text(path), type = (property('type', text) ?? '').replace(/["']/g, '').trim().toLowerCase(), out: string[] = [];
  if (/^\s+---\n/.test(text)) out.push(`${path}: its properties have to start on the very first line.`);
  if (/^---\n(?:(?!---).*\n)*?Type:/.test(text)) out.push(`${path}: “Type” has to be “type”, in small letters.`);
  if (type === 'day' && !index.days.has(path)) out.push(`${path}: its day isn’t one in the calendar. “day” is year-month-day in numbers, and “calendar” one of ${calendars().map(c => c.name).join(', ')}.`);
  const e = index.events.get(path); if (e) { if (e.start == null) out.push(`${path}: the event has no first day that can be read.`); else if (e.end != null && e.end < e.start) out.push(`${path}: the event ends before it begins.`); for (const l of e.links) if (!index.isPlace(index.find(l) ?? '')) out.push(`${path}: “${target(l)}” isn’t a place.`); }
  return [...out, ...dayWrong(path, index)];
}
export function worldWrong(index: Index, pins: Pin[]): string[] {
  const out = index.all.flatMap(p => noteWrong(p, index)), steps = [...index.days].sort((a, b) => a[1].n - b[1].n).flatMap(([p, d]) => Movement.split(body(index.text(p))).lines.flatMap(l => Movement.step(l, d.n, index) ?? []));
  const left = new Map<string, Movement.Step>(), pinned = new Set(everywhere(pins, index).map(p => p.path)), bare = new Set<string>();
  for (const s of Movement.together(steps)) { if (s.place && !pinned.has(s.place)) bare.add(s.place); if (s.leaves) { const l = left.get(s.whom); if (l) out.push(`${last(s.whom)} leaves ${last(l.place)} on ${WorldDate.of(l.day).title} and never arrives, but leaves again on ${WorldDate.of(s.day).title}.`); left.set(s.whom, s); } else left.delete(s.whom); }
  for (const s of left.values()) out.push(`${last(s.whom)} leaves ${last(s.place)} on ${WorldDate.of(s.day).title} and never arrives anywhere.`);
  for (const p of bare) out.push(`${last(p)} is in a journey but has no pin on the map, so the journey can’t be drawn. put_pins puts one down.`);
  return [...new Set(out)];
}
