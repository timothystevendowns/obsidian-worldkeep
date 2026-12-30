// The last that is known of something: the day it was last heard of, and where that was.
import { everywhere } from './pins';
import { last, links } from './index';
import type { State } from '../world';

/** `places` are the ones its own note names. `place` is always one that is on the map. */
export function trail({ index, line, pins, on }: Pick<State, 'index' | 'line' | 'pins' | 'on'>, path: string, places: string[] = []): { kind: string; name: string; day?: number; place?: string } {
  const kind = index.kindOf(path) ?? '', name = last(path), who = line?.page.ents.findIndex(e => e.k === kind && e.n === name) ?? -1, days = who < 0 ? [] : line!.page.days.filter(d => d.e.includes(who)).map(d => d.s).sort((a, b) => b - a), day = on.timeline ? days[0] : undefined;
  if (!on.world) return { kind, name, day };
  const known = new Set(everywhere(pins, index).map(p => p.path)), there = (p?: string) => p && known.has(p) ? p : undefined; let place: string | undefined;
  // A place is where it is, or else where what it lies in is.
  if (index.isPlace(path)) return { kind, name, day, place: there(path) ?? [...index.around(path)].reverse().find(p => there(p)) };
  if (line) {
    const steps = line.moves.filter(m => m.whom === path && there(m.place)); if (steps.length) place = steps.reduce((a, b) => b.day >= a.day ? b : a).place;
    // What happened in a campaign is told by its days, and anything else by the words of what happened.
    if (!place) { const on = new Set(days), told = line.happened.filter(h => there(h.place) && on.has(h.day) && (kind === 'Campaigns' || links(h.title).some(l => index.find(l) === path))); if (told.length) place = told.reduce((a, b) => b.day >= a.day ? b : a).place; }
  }
  place ??= places.map(l => there(index.find(l))).filter(Boolean).at(-1) ?? there(path); return { kind, name, day, place };
}
