// The order of Worldkeep's buttons at the side.
const LEAD = ['Open the world', 'Open the timeline', 'Open the days and events'];
/** `all` are the side's buttons in order, and `ours` picks Worldkeep's. The world, the calendars and their days lead the first time, when `known` is empty. After that the order is left as it is, but Obsidian puts a button it hasn't seen before above the rest, so a new one goes after the others, or after the one it belongs behind. Buttons that aren't ours keep their places. */
export function arranged<T extends { id: string }>(all: T[], ours: (x: T) => string | undefined, known?: string[]): T[] {
  const mine = all.filter(x => ours(x) != null), rank = (x: T): number => { const n = ours(x)!, i = LEAD.indexOf(n); return known ? Number(!known.includes(n)) : i < 0 ? LEAD.length : i; };
  const now = mine.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map(o => o.x); let n = 0;
  if (known) for (const [i, name] of LEAD.entries()) { if (!i || known.includes(name)) continue; const from = now.findIndex(x => ours(x) === name), after = now.findIndex(x => ours(x) === LEAD[i - 1]); if (from > after && after >= 0) now.splice(after + 1, 0, ...now.splice(from, 1)); }
  return all.map(x => ours(x) != null ? now[n++]! : x);
}
