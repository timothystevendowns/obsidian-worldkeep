// Deleting something: its note, and what must go with it so that the rest still makes sense.
import { planOf } from './daynote';
import type { Change } from './edits';
import { Index, Problem, last } from './index';
import * as Movement from './movement';
import { Pin, gone } from './pins';
import { kindOf, noteOf, records } from './records';
import { afterwards, played } from './sessions';

const some = (n: number, one: string, more: string): string => n === 1 ? `1 ${one}` : `${n} ${more}`, bare = (l: string): string => l.trim();
/** A day's note without someone's or something's own births, deaths and travels. Whoever went along with them goes alone. Gives how many lines went, too. */
export function forgotten(path: string, text: string, day: number, index: Index): { text: string; count: number } {
  let at = '', count = 0; const out: string[] = [];
  for (const l of text.split('\n')) {
    if (/^#+\s/.test(l)) at = l.match(/^#+\s+(Movement|Span):?\s*$/i)?.[1]?.toLowerCase() ?? '';
    if (at === 'span' && Movement.life(bare(l), day, index)?.whom === path) { count++; continue; }
    const s = at === 'movement' ? Movement.step(bare(l), day, index) : undefined;
    if (s?.whom === path || s?.with === path && !s.place) { count++; continue; }
    if (s?.with === path) { const alone = l.replace(/ *(?:\| *)?\bwith +\[\[[^\]]+\]\]/i, '').trimEnd(); out.push(Movement.step(bare(alone), day, index) ? alone : `${alone.replace(/\.$/, '')} | foot`); count++; continue; }
    out.push(l);
  }
  if (!count) return { text, count };
  // An emptied heading goes too.
  const kept = out.filter((l, i) => !/^#+\s+(Movement|Span):?\s*$/i.test(l) || !(out.slice(i + 1).find(x => x.trim())?.startsWith('#') ?? true));
  return { text: kept.length === out.length ? out.join('\n') : kept.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n', count };
}
/** What changes when a note is deleted, and what to say of it first. */
export function erasing(path: string, index: Index, pins: Pin[]): { changes: Change[]; says: string[] } {
  const name = last(path), says: string[] = []; if (!index.has(path)) throw new Problem(`${name} isn’t in the vault any more.`); if (path === index.world) throw new Problem(`Everything lies in ${name}, so it can’t be deleted.`);
  let changes: Change[] = [{ path: path + '.md', before: index.text(path) }]; const place = index.isPlace(path), campaign = index.isCampaign(path), session = index.sessions.includes(path), all = played(index), rec = records(index).find(r => r.path === path);
  if (rec) { const n = all.sessions.filter(s => s.session.awards.some(a => kindOf(a) === rec.kind && noteOf(index, rec.kind, a.name) === path)).length; if (n) throw new Problem(`${name} is in ${some(n, 'session', 'sessions')}, which would make its note again. Take it out of ${n === 1 ? 'that' : 'those'} first.`); }
  if (campaign) { const mine = all.sessions.filter(s => s.session.campaign === name); changes.push(...mine.map(s => ({ path: s.path + '.md', before: index.text(s.path) }))); if (mine.length) says.push(`Its ${some(mine.length, 'session goes', 'sessions go')} with it, and the XP earned there.`); }
  const own = index.days.get(path); if (own) { const n = Object.values(planOf(path, own.n, index).rows).flat().length; says.push(n ? `The ${some(n, 'event, span or movement', 'events, spans and movements')} told of in it ${n === 1 ? 'goes' : 'go'} too.` : 'There are no events, spans or movements in it.'); }
  if (session) says.push('The XP earned in it goes too.');
  if (place) { const x = gone(path, pins, index); if (x.count) says.push(`${x.count > 1 ? `${x.count === 2 ? 'Both' : `All ${x.count}`} of its pins${x.maps > 1 ? `, on ${x.maps} maps,` : ''} go` : 'Its pin goes'} with it.`); if (x.within.length) says.push(`${some(x.within.length, 'place that lies in it stays', 'places that lie in it stay')}.`); }
  else {
    let count = 0; for (const [note, { n }] of index.days) { if (note === path) continue; const before = index.text(note), x = forgotten(path, before, n, index); if (x.count) { count += x.count; changes.push({ path: note + '.md', before, after: x.text }); } }
    if (count) says.push(`${some(count, 'line', 'lines')} about where and when ${name} was ${count === 1 ? 'goes' : 'go'} from the days’ notes.`);
    if (index.isFaction(path)) { const n = index.labelled('factions').filter(p => p !== path && index.around(p).at(-1) === path).length; if (n) says.push(`${some(n, 'faction that is part of it stays', 'factions that are part of it stay')}.`); }
  }
  const { linked } = gone(path, [], index); if (linked) says.push(`${some(linked, `other note names ${name} and is`, `other notes name ${name} and are`)} otherwise left as written.`);
  if (campaign || session) changes = afterwards(index, changes); return { changes, says };
}
