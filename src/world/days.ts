// What becomes of the days that have notes when the calendars change. A note keeps its own date: only the name of its calendar is ever written anew.
import { Calendar, WorldDate, calendars, trying, writeCalendars, CALENDAR_FILE } from './calendar';
import type { Change } from './edits';
import { Index, Problem, last, property } from './index';
import { setting } from './place';

/** A calendar being changed. `was` is which calendar, or which of its months, it was before, if it was there. */
export type Edited = Omit<Calendar, 'months'> & { was?: number; months: { name: string; days: number; was?: number }[] };
export const edited = (): Edited[] => calendars().map((c, was) => ({ name: c.name, year: c.year, date: c.date, note: c.note, was, months: c.months.map((m, was) => ({ ...m, was })), ...(c.starts ? { starts: { on: [...c.starts.on], as: [...c.starts.as] } as Calendar['starts'] } : {}) }));
export const bare = (l: Edited[]): Calendar[] => l.map((c, i) => ({ name: c.name.trim(), year: c.year.trim(), date: c.date, note: c.note, months: c.months.map(m => ({ name: m.name.trim(), days: m.days })), ...(i && c.starts ? { starts: c.starts } : {}) }));

const some = (l: string[], many: string, one: string): string => `${l.length === 1 ? `${last(l[0]!)} ${one}` : `${l.length.toLocaleString('en')} notes, such as ${last(l[0]!)}, ${many}`}`;
/** Why days with notes would be left without a date, if they would. */
export function stranded(list: Edited[], index: Index): string | undefined {
  const gone: string[] = [], shifted: string[] = [], short: string[] = [];
  for (const [p, d] of index.days) {
    const at = WorldDate.within(d.cal, d.n), c = list.find(c => c.was === d.cal); if (!c) { gone.push(p); continue; }
    const m = c.months[at.part]; if (m?.was !== at.part) shifted.push(p); else if (m.days < at.day) short.push(p);
  }
  if (gone.length) return `${some(gone, 'are', 'is')} in the calendar you took out.`;
  if (shifted.length) return `${some(shifted, 'are', 'is')} in a month you took out, or in one after it, which would then be another month.`;
  if (short.length) return `${some(short, 'are on days', 'is on a day')} that the shorter month no longer has.`;
  return undefined;
}
/** The file with the calendars, and the notes that name one that is now called something else. */
export function settled(list: Edited[], index: Index, before: string | undefined): Change[] {
  const why = stranded(list, index); if (why) throw new Problem(why);
  const fresh = bare(list), end = list.length - 1, notes: Change[] = [];
  for (const [p, d] of index.days) {
    const text = index.text(p); if (!property('type', text)) continue; const to = list.findIndex(c => c.was === d.cal), had = property('calendar', text)?.replace(/["']/g, '').trim();
    // A day that names no calendar is in the last one.
    if (had ? had.toLowerCase() !== fresh[to]!.name.toLowerCase() : to !== end) notes.push({ path: p + '.md', before: text, after: setting('calendar', fresh[to]!.name, text) });
  }
  // Something may still name a day by the old name of its month, or a day that has no note.
  const count = (i: Index) => [i.days.size, ...[...i.events.values()].flatMap(e => [e.start != null, e.end != null])].join(), was = count(index);
  const then = trying(fresh, () => count(index.with(notes)));
  if (then !== was) throw new Problem('Some events or days are named by a month that would no longer be there. Give those days a note first.');
  return [{ path: CALENDAR_FILE, before, after: writeCalendars(fresh) }, ...notes];
}
