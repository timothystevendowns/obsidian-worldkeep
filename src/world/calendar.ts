// The world's calendars. Every day has a number, counted from the first day of the first calendar's first year. Each calendar hands over to the next on a set day.
// They are kept in one file in the vault. The notes of the days say their own dates, so the numbers are worked out afresh each time.

export const CALENDAR_FILE = 'Worldkeep/Calendars.json';
export interface Month { name: string; days: number }
/** A year, a month and a day, each counted from one. */
export type Parts = [number, number, number];
/** How a date is written, before its year. */
export const STYLES = ['day month', 'month day', 'month, day n'] as const;
export type Style = typeof STYLES[number];
/** `year` is what a year is called, and `note` what the note of a day is called unless someone gives it another name. Every calendar but the first `starts` on a day of the one before it, which it calls something of its own. */
export interface Calendar { name: string; year: string; date: Style; note: string; months: Month[]; starts?: { on: Parts; as: Parts } }
/** A calendar with its place in time: `from` is the day it takes over, and `first` the day its first year begins or would have. */
export interface Placed extends Calendar { from: number; first: number; length: number; before: number[] }

export const NOTE = '{year}-{mm}-{dd}';
/** What a world has until it is given its own. */
export const plainCalendars = (): Calendar[] => [{
  name: 'Calendar', year: 'Year', date: 'day month', note: NOTE,
  months: ([['January', 31], ['February', 28], ['March', 31], ['April', 30], ['May', 31], ['June', 30], ['July', 31], ['August', 31], ['September', 30], ['October', 31], ['November', 30], ['December', 31]] as const).map(([name, days]) => ({ name, days })),
}];
/** The two calendars that were part of Worldkeep itself, for a vault with days in them and no file yet. */
export const oldCalendars = (): Calendar[] => [
  { name: 'Pre-Serahic', year: 'Cycle', date: 'month, day n', note: '{yearth} Cycle - {month} Season - {dayth} Day', months: ['Spring', 'Summer', 'Turnfall', 'Winter'].map(name => ({ name, days: 90 })) },
  { name: 'Serahic', year: 'Year', date: 'day month', note: NOTE, months: ['Janumind', 'Feruamind', 'Marchuamind', 'Aipplemind', 'Meimind', 'Jumind', 'Julaanmind', 'Gustmind', 'Septermind', 'Octermind', 'Nonvermind', 'Dennermind'].map(name => ({ name, days: 30 })), starts: { on: [6012, 1, 3], as: [1, 4, 3] } },
];

/** How many days after the first day of year 1 a date is. */
const after = (c: { length: number; before: number[] }, [y, m, d]: Parts): number => (y - 1) * c.length + c.before[m - 1]! + d - 1;
export const valid = (c: Calendar, [y, m, d]: Parts): boolean => [y, m, d].every(Number.isInteger) && y >= 1 && m >= 1 && m <= c.months.length && d >= 1 && d <= c.months[m - 1]!.days;
export function placed(list: Calendar[]): Placed[] {
  const out: Placed[] = [];
  for (const c of list) {
    let length = 0; const before = c.months.map(m => { const a = length; length += m.days; return a; }), last = out.at(-1), at = { length, before };
    const from = last && c.starts ? last.first + after(last, c.starts.on) : 0; out.push({ ...c, ...at, from, first: last && c.starts ? from - after(at, c.starts.as) : 0 });
  }
  return out;
}
/** What is wrong with a list of calendars, if anything is. */
export function wrongCalendars(list: Calendar[]): string | undefined {
  if (!list.length) return 'A world has at least one calendar.';
  for (const [i, c] of list.entries()) {
    const called = c.name.trim() || 'The calendar';
    if (!c.name.trim()) return 'Give the calendar a name.'; if (/["'\n]/.test(c.name)) return 'A calendar’s name can’t have quotes in it.';
    if (list.some((x, k) => k < i && x.name.trim().toLowerCase() === c.name.trim().toLowerCase())) return `There are two calendars called ${called}.`;
    if (!c.year.trim()) return `Say what ${called} calls a year.`; if (!c.months.length) return `${called} needs at least one month.`;
    for (const m of c.months) { if (!m.name.trim()) return `A month of ${called} has no name.`; if (!Number.isInteger(m.days) || m.days < 1 || m.days > 1000) return `${m.name} has from 1 to 1,000 days.`; }
    const twice = c.months.find((m, k) => c.months.findIndex(x => x.name.trim().toLowerCase() === m.name.trim().toLowerCase()) !== k); if (twice) return `${called} has two months called ${twice.name}.`;
    if (!i) continue; const b = list[i - 1]!; if (!c.starts) return `Say when ${called} begins.`;
    if (!valid(b, c.starts.on)) return `${b.name} has no such day for ${called} to begin on.`; if (!valid(c, c.starts.as)) return `${called} has no such day to begin with.`;
  }
  const at = placed(list); for (let i = 1; i < at.length; i++) if (at[i]!.from <= at[i - 1]!.from) return `${at[i]!.name} has to begin after ${at[i - 1]!.name} does.`;
  return undefined;
}
/** Reads the file, if there is one. `old` says whether the vault has days in the two calendars that came first. */
export function readCalendars(text: string | undefined, old: () => boolean): Calendar[] {
  if (text == null) return old() ? oldCalendars() : plainCalendars();
  let list: Calendar[] | undefined; const word = (v: unknown, or: string) => typeof v === 'string' && v.trim() ? v.trim() : or, parts = (v: unknown): Parts => { const m = String(v ?? '').match(/^(\d+)-(\d+)-(\d+)$/); return m ? [+m[1]!, +m[2]!, +m[3]!] : [0, 0, 0]; };
  try {
    list = (JSON.parse(text).calendars as any[]).map((c, i) => ({
      name: word(c.name, ''), year: word(c.year, 'Year'), date: STYLES.includes(c.date) ? c.date : STYLES[0], note: word(c.note, NOTE), months: (c.months as any[]).map(m => ({ name: word(m.name, ''), days: m.days })),
      ...(i ? { starts: { on: parts(c.starts?.on), as: parts(c.starts?.as) } } : {}),
    }));
  } catch { /* said below */ }
  const why = list ? wrongCalendars(list) : 'It isn’t written as it should be.'; if (!list || why) throw new Error(`${CALENDAR_FILE} can’t be read. ${why}`);
  return list;
}
export const writeCalendars = (list: Calendar[]): string => JSON.stringify({ calendars: list.map((c, i) => ({ name: c.name.trim(), year: c.year.trim(), date: c.date, note: c.note, months: c.months.map(m => ({ name: m.name.trim(), days: m.days })), ...(i && c.starts ? { starts: { on: c.starts.on.join('-'), as: c.starts.as.join('-') } } : {}) })) }, null, 2) + '\n';
/** Whether any of these notes is a day in the older of the two calendars that came first. */
export const hasOld = (texts: Iterable<string>): boolean => { for (const t of texts) if (/^---\n(?:(?!---).*\n)*?calendar: *["']?(?:Pre-)?Serahic["']? *\n/.test(t)) return true; return false; };

let now: readonly Placed[] = placed(plainCalendars()), said = '';
/** The calendars that dates are read and written with. There is one vault, so there is one set of them. */
export const calendars = (): readonly Placed[] => now;
export function use(list: Calendar[]): void { const s = JSON.stringify(list); if (s !== said) { now = placed(list); said = s; } }
/** Works something out as it would be with other calendars. */
export function trying<T>(list: Calendar[], what: () => T): T { const was = now, words = said; use(list); try { return what(); } finally { now = was; said = words; } }

/** The day that a date in one of the calendars says, written as its year, month and day. */
export function dated(cal: number, date: string): number | undefined {
  const m = date.match(/^(\d+)-(\d+)-(\d+)$/), c = now[cal]; if (!m || !c) return undefined;
  const p: Parts = [+m[1]!, +m[2]!, +m[3]!]; return valid(c, p) ? c.first + after(c, p) : undefined;
}
const plainly = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The day a note's name says, if it is one, and its calendar. */
export function named(name: string): { n: number; cal: number } | undefined {
  for (let i = now.length - 1; i >= 0; i--) {
    const c = now[i]!, keys: string[] = [], shape = c.note.split(/(\{\w+\})/).map(t => {
      const k = t.match(/^\{(\w+)\}$/)?.[1]; if (!k) return plainly(t); keys.push(k); return k === 'month' ? `(${c.months.map(m => plainly(m.name)).join('|')})` : k.endsWith('th') ? '(\\d+)[a-z]{2}' : '(\\d+)';
    }).join(''), m = name.match(new RegExp(`^${shape}$`, 'i')); if (!m) continue;
    const at = (...k: string[]) => m[keys.findIndex(x => k.includes(x)) + 1] ?? '', month = at('month'), part = keys.includes('month') ? c.months.findIndex(x => x.name.toLowerCase() === month.toLowerCase()) + 1 : +at('mm');
    const n = dated(i, `${+at('year', 'yearth')}-${part}-${+at('dd', 'dayth')}`); if (n != null) return { n, cal: i };
  }
  return undefined;
}
export const numberOf = (name: string): number | undefined => named(name)?.n;

export class WorldDate {
  constructor(public cal: number, public year: number, public part: number, public day: number) {}
  static of(n: number): WorldDate { let i = now.length - 1; while (i && n < now[i]!.from) i--; return WorldDate.within(i, n); }
  /** The day as one calendar says it, even where another has taken over. */
  static within(cal: number, n: number): WorldDate { const c = now[cal]!, m = n - c.first, y = Math.floor(m / c.length), r = m - y * c.length; let p = c.months.length - 1; while (p && c.before[p]! > r) p--; return new WorldDate(cal, y + 1, p, r - c.before[p]! + 1); }
  /** The day nearest to what is asked for, as a month may have fewer days. */
  static near(cal: number, year: number, part: number, day: number): WorldDate { return new WorldDate(cal, year, part, Math.min(day, now[cal]!.months[part]!.days)); }
  private get c(): Placed { return now[this.cal] ?? now.at(-1)!; }
  get parts(): string[] { return this.c.months.map(m => m.name); }
  get length(): number { return this.c.months[this.part]!.days; }
  get number(): number { return this.c.first + after(this.c, [this.year, this.part + 1, this.day]); }
  get title(): string { return written(this.c, [this.year, this.part + 1, this.day]); }
  /** The year as an event says it. */
  get when(): string { return this.c.year === 'Year' ? `${this.year}` : `${this.c.year} ${this.year}`; }
  get calendar(): string { return this.c.name; }
  /** The properties at the top of this day's note. */
  get top(): string { return `---\ntype: day\ncalendar: ${this.calendar}\nday: ${this.year}-${two(this.part + 1)}-${two(this.day)}\n---\n`; }
  /** What a note for this day is called, unless someone gives it another name. */
  get name(): string {
    const th = (n: number) => n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th', say: Record<string, string> = { year: `${this.year}`, yearth: this.year + th(this.year), month: this.parts[this.part]!, mm: two(this.part + 1), dd: two(this.day), dayth: two(this.day) + th(this.day) };
    return this.c.note.replace(/\{(\w+)\}/g, (all, k) => say[k] ?? all);
  }
  /** Why this day can't have a note, if it can't. */
  get problem(): string | undefined {
    if (!(this.year >= 1)) return `The ${this.c.year.toLowerCase()} must be 1 or more.`;
    const next = now[this.cal + 1], n = this.number;
    if (next && n > next.from) return `The ${this.c.name} calendar ends on ${WorldDate.within(this.cal, next.from).title}. Use the ${next.name} calendar from then on.`;
    if (this.cal && n < this.c.from) return `The ${this.c.name} calendar starts on ${WorldDate.within(this.cal, this.c.from).title}. Use the ${now[this.cal - 1]!.name} calendar before that.`;
    return undefined;
  }
}
const two = (n: number): string => String(n).padStart(2, '0');
/** A date in words, as its calendar writes it. */
export function written(c: Calendar, [y, m, d]: Parts): string {
  const month = c.months[m - 1]?.name ?? '', own = c.year.trim() !== 'Year', day = c.date === 'day month' ? `${d} ${month}` : c.date === 'month day' ? `${month} ${d}` : `${month}, day ${d}`;
  return own ? `${day}, ${c.year.trim().toLowerCase()} ${y}` : day + (c.date === 'day month' ? ' ' : ', ') + y;
}
/** The calendars as the timeline and the globe are told of them. */
export interface Told { n: string; w: string; t: Style; f: number; o: number; m: [string, number][] }
export const toldCalendars = (): Told[] => now.map(c => ({ n: c.name, w: c.year, t: c.date, f: c.from, o: c.first, m: c.months.map(m => [m.name, m.days]) }));
/** The length of a year in the calendar that comes last. */
export const yearLength = (): number => now.at(-1)!.length;
