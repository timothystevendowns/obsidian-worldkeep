// Adding to a day's note, and what the forms offer while typing.
import { WorldDate } from './calendar';
import type { Change } from './edits';
import { isFaith } from './factions';
import { Index, isTags, last, links, property, tags, target, TOP } from './index';
import * as Movement from './movement';

/** Something to link to or tag with. A tag has no `link`. */
export interface Choice { name: string; detail: string; link: string; key: string }

/** Without accents, apostrophes or capitals, so that "saiel" finds Sai’elon. */
export const simple = (s: string): string => s.normalize('NFD').replace(/[\p{M}'’‘]/gu, '').toLowerCase();
/** A tag as Obsidian writes them: no spaces, and not only digits. */
export function tagOf(s: string): Choice | undefined {
  const t = s.trim().replace(/^#+/, '').replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_/-]/gu, '');
  return /[^\p{N}]/u.test(t) ? { name: '#' + t, detail: 'Tag', link: '', key: simple(t) } : undefined;
}

/** What a faction is offered as: one can be believed in, belonged to or come from. */
function faction(p: string, index: Index): string { const k = (property('kind', index.text(p)) ?? '').replace(/["']/g, '').trim().toLowerCase(); return isFaith(k) ? 'Religion or god' : k === 'culture' ? 'Culture' : 'Faction'; }
/** What lore is offered as, by its kind. */
function lore(p: string, index: Index): string { const k = (property('kind', index.text(p)) ?? '').replace(/["']/g, '').trim(); return k ? k[0]!.toUpperCase() + k.slice(1) : 'Lore'; }
export function choices(index: Index): Choice[] {
  const sessions = new Set(index.sessions), players = new Set(index.players);
  // What has no type isn't part of the world.
  return index.all.filter(p => index.typeOf(p)).map(p => {
    const n = last(p), type = index.typeOf(p), detail = index.isCampaign(p) ? (index.isOneShot(p) ? 'One shot' : 'Campaign') : sessions.has(p) ? 'Session' : players.has(p) ? 'Player' : index.days.has(p) ? 'Day' : index.events.has(p) ? 'Event' : index.isCharacter(p) ? 'Character' : index.isItem(p) ? 'Item' : index.isLore(p) ? lore(p, index) : index.isFaction(p) ? faction(p, index) : index.isPlace(p) ? 'Place' : type[0]!.toUpperCase() + type.slice(1);
    // Where two notes share a name, the one a bare link would miss is linked by its path.
    return { name: n, detail, link: index.find(n) === p ? n : `${p}|${n}`, key: simple(n) };
  });
}
/** The best matches for what has been typed. */
export function matches(typed: string, all: Choice[]): Choice[] {
  const q = simple(typed.trim()); if (!q) return [];
  const rank = (k: string) => k === q ? 0 : k.startsWith(q) ? 1 : k.includes(' ' + q) ? 2 : k.includes(q) ? 3 : 9;
  return all.map(c => ({ c, r: rank(c.key) })).filter(x => x.r < 9).sort((a, b) => a.r - b.r || a.c.key.length - b.c.key.length || (a.c.key < b.c.key ? -1 : 1)).slice(0, 7).map(x => x.c);
}
/** For the tags box: tags in use, then notes, then the words as a new tag. Typing # first leaves the notes out. */
export function tagMatches(typed: string, used: Choice[], notes: Choice[]): Choice[] {
  const word = typed.replace(/^#+/, ''), out = [...matches(word, used), ...(typed.startsWith('#') ? [] : matches(word, notes.filter(n => n.detail !== 'Day' && !/^(Session |Stat Block|Goal )/.test(n.name))))].slice(0, 6), fresh = tagOf(word);
  if (fresh && !used.some(t => t.key === fresh.key)) out.push({ ...fresh, detail: 'New tag' });
  return out;
}
/** Links in a text that lead to no note. */
export const missing = (text: string, index: Index): string[] => [...new Set(links(text).map(target).filter(t => t && !index.notes.has(t.toLowerCase()) && !index.names.has(t.toLowerCase())))];

/** The path of the note there is for a day, or of the one there would be, and whether it is there. */
export function dayNote(date: WorldDate, index: Index): { path: string; there: boolean } {
  const there = index.dayNote(date); if (there) return { path: there, there: true };
  // A new one goes beside the nearest day of the same calendar, so everybody can keep their days where they like.
  let near: string | undefined, far = Infinity; for (const [p, d] of index.days) { const x = Math.abs(d.n - date.number) + (d.cal === date.cal ? 0 : 1e9); if (x < far) { near = p; far = x; } }
  const beside = near == null ? 'Days/' : near.slice(0, near.lastIndexOf('/') + 1); return { path: beside + date.name, there: false };
}

/** The day's note with a text added, or started. What was there stays; names and tags go at the end, without repeats. `event` is what happened in a few words. `over` is the note as it is about to be, if it is being changed already. */
export function written(text: string, date: WorldDate, picked: Choice[], event: string, index: Index, over?: string): Change {
  const { path, there } = dayNote(date, index), whole = over ?? (there ? index.text(path) : ''), had = whole.match(TOP)?.[0], top = had ? had + '\n' : there ? '' : date.top, old = had ? whole.slice(had.length).replace(/^\n/, '') : whole;
  // The events, and who was born, died and went where, stay last, below the story.
  const all = Movement.split(old, 'Events'), fresh = Movement.split(text, 'Events'), events = [...all.lines, ...fresh.lines], name = event.split(/\s+/).filter(Boolean).join(' ');
  if (name) {
    const place = [...links(fresh.story), ...picked.filter(t => t.link).map(t => t.link)].map(target).find(l => index.isPlace(index.find(l) ?? ''));
    events.push(`- ${name}${place ? ` | [[${place}]]` : ''}`);
  }
  const before = Movement.split(all.story, 'Span'), next = Movement.split(fresh.story, 'Span'), was = Movement.split(before.story), added = Movement.split(next.story);
  const lines = was.story.trim().split('\n'); let names: string[] = [], words: string[] = [];
  while (lines.length) {
    const l = lines[lines.length - 1]!;
    if (!l.trim()) lines.pop();
    else if (!words.length && isTags(l)) { words = tags(l); lines.pop(); }
    else if (!names.length && /^Related: \[\[[^\]]+\]\](, \[\[[^\]]+\]\])*\s*$/.test(l)) { names = links(l); lines.pop(); }
    else break;
  }
  const body = [lines.join('\n'), added.story].filter(Boolean).join('\n\n'), low = (l: string) => target(l).toLowerCase(), said = new Set(links(body).map(low));
  for (const t of picked) {
    if (!t.link) { if (!words.some(w => w.toLowerCase() === t.name.toLowerCase())) words.push(t.name); }
    else if (!said.has(low(t.link)) && !names.some(n => low(n) === low(t.link))) names.push(t.link);
  }
  const lives = [...before.lines, ...next.lines], moved = [...was.lines, ...added.lines];
  const out = [body, names.length ? 'Related: ' + names.map(n => `[[${n}]]`).join(', ') : '', words.join(' '), events.length ? '## Events\n' + events.join('\n') : '', lives.length ? '## Span\n' + lives.join('\n') : '', moved.length ? '## Movement\n' + moved.join('\n') : ''];
  return { path: path + '.md', before: there ? index.text(path) : undefined, after: top + out.filter(Boolean).join('\n\n') + '\n' };
}
