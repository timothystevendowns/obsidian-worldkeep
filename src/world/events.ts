// What happened, in one shape: a name, a first day, maybe a last one, and where. One on a single day is a line in that day's note, and a long one has a note of its own.
import { most } from './homes';
import { WorldDate } from './calendar';
import type { Change } from './edits';
import { written } from './entry';
import { Index, TOP, body, last, plain, untagged } from './index';
import * as Movement from './movement';
import { linkTo, setting } from './place';
import { html } from './timeline';

export interface Item {
  /** Its own note, or the note of its day. Empty for a new one. */
  path: string;
  /** The line that tells of it, if it has no note of its own. */
  line?: string;
  name: string; long: boolean; kind: string; start?: WorldDate;
  /** Without one it is still going on. */
  end?: WorldDate;
  /** Links to where it was, as they are written. */
  places: string[];
  /** Chosen for it. Without it, a long one gets one that nothing beside it has, and one on a day looks like the rest. */
  colour?: string;
  /** What its own note says of it. */
  text: string;
}
export const key = (i: Item): string => i.path + (i.line ? '\n' + i.line : '');
/** The name as it reads, without its links. */
export const called = (i: Item, index: Index): string => plain(untagged(html(i.name, index))) || i.name;

export function items(index: Index): Item[] {
  const out: Item[] = [];
  for (const [path, e] of index.events) out.push({ path, name: last(path), long: true, kind: e.kind, start: e.start == null ? undefined : WorldDate.of(e.start), end: e.end == null ? undefined : WorldDate.of(e.end), places: e.links, colour: e.colour, text: body(index.text(path)) });
  for (const [path, d] of index.days) for (const line of Movement.split(body(index.text(path)), 'Events').lines) {
    const m = Movement.happening(line, d.n, index); if (!m) continue; const at = WorldDate.of(d.n), where = Movement.coloured(line).said.match(/\| *\[\[([^\]]+)\]\] *$/)?.[1];
    out.push({ path, line, name: m.title, long: false, kind: '', start: at, end: at, places: where ? [where] : [], colour: m.colour, text: '' });
  }
  return out.sort((a, b) => (a.start?.number ?? -1) - (b.start?.number ?? -1) || Number(b.long) - Number(a.long));
}

export function wrong(i: Item, was: Item, index: Index, named: (name: string, was?: string) => string | undefined): string | undefined {
  if (!i.name.trim()) return 'Give it a name.';
  if (!i.start) return 'Choose the day it began.';
  if (i.end && i.end.number < i.start.number) return 'It can’t end before it begins.';
  for (const d of [i.start, i.end]) { const why = d?.problem; if (why) return why; }
  if (i.long) return i.name.trim() === was.name && was.long && was.path ? undefined : named(i.name.trim(), was.long && was.path ? was.name : undefined);
  return /\n|\|(?![^[]*\]\])/.test(i.name) ? 'The name can’t have a | in it.' : i.places.length > 1 ? 'Something on one day has one place. Make it long to give it more.' : undefined;
}

const lineOf = (i: Item): string => `- ${i.name.trim()}${i.places[0] ? ` | [[${i.places[0]}]]` : ''}${i.colour ? ` %%colour ${i.colour.slice(1)}%%` : ''}`;
/** A day's note with a line of its Events changed, or taken out along with a heading left empty. */
function relined(text: string, line: string, now?: string): string {
  let inside = false, done = false; const out: string[] = [];
  for (const l of text.split('\n')) {
    if (/^#+\s/.test(l)) inside = /^#+\s+Events:?\s*$/i.test(l);
    if (inside && !done && l.trim() === line) { done = true; if (now != null) out.push(now); continue; } out.push(l);
  }
  const top = text.match(TOP)?.[0] ?? '', kept = now != null ? out : out.filter((l, i) => !/^#+\s+Events:?\s*$/i.test(l) || !(out.slice(i + 1).find(x => x.trim())?.startsWith('#') ?? true));
  return now != null ? kept.join('\n') : top + (top ? '\n' : '') + body(kept.join('\n')).replace(/\n{3,}/g, '\n\n') + (body(kept.join('\n')) ? '\n' : '');
}

/** Where a new long event goes: with the others. */
export const home = (index: Index): string => most([...index.events.keys()], 'Events/');

function note(i: Item, index: Index, old = ''): string {
  let t = old || '---\ntype: event\nkind:\nstart:\nend:\nplaces:\n---\n';
  for (const [k, v] of [['type', 'event'], ['kind', i.kind.trim()], ['start', `"[[${linkTo(i.start!, index)}]]"`], ['end', i.end ? `"[[${linkTo(i.end, index)}]]"` : ''], ['places', i.places.length ? `[${i.places.map(p => `"[[${p}]]"`).join(', ')}]` : '']] as const) t = setting(k, v, unlisted(k, t));
  const hue = /^color:/m.test(t.match(TOP)![0]) ? 'color' : 'colour'; if (i.colour || new RegExp(`^${hue}:`, 'm').test(t.match(TOP)![0])) t = setting(hue, i.colour ? `"${i.colour}"` : '', t);
  const top = t.match(TOP)![0]; return `${top}\n${i.text.trim()}${i.text.trim() ? '\n' : ''}`;
}
/** A list Obsidian wrote with one thing to a line is taken off, as it is written on one line here. */
function unlisted(k: string, t: string): string { const top = t.match(TOP)?.[0]; return top ? top.replace(new RegExp(`^(${k}:)[ \\t]*(?:\\n[ \\t]*- .*)+`, 'm'), '$1') + t.slice(top.length) : t; }

/** The changes that save an event. If its own note gets another name, Obsidian renames it after. */
export function saved(was: Item, now: Item, index: Index): Change[] {
  if (now.long && was.long && was.path) { const old = index.text(was.path); return [{ path: was.path + '.md', before: old, after: note(now, index, old) }]; }
  if (!now.long && was.line && was.start!.number === now.start!.number) { const old = index.text(was.path); return [{ path: was.path + '.md', before: old, after: relined(old, was.line, lineOf(now)) }]; }
  const out: Change[] = was.path ? removed(was, index) : [], after = index.with(out);
  if (now.long) out.push({ path: home(index) + now.name.trim().normalize('NFC') + '.md', after: note(now, index) });
  else { const c = written([now.text.trim(), '## Events\n' + lineOf(now)].filter(Boolean).join('\n\n'), now.start!, [], '', after), one = out.find(o => o.path === c.path); if (one) one.after = c.after; else out.push(c); }
  return out;
}
export function removed(i: Item, index: Index): Change[] { const old = index.text(i.path); return [{ path: i.path + '.md', before: old, after: i.line ? relined(old, i.line) : undefined }]; }

/** What a day's story says of the long events that begin or end on it. */
export function told(day: number, index: Index): { line: string; paths: string[] }[] {
  const at = (begins: boolean) => [...index.events].filter(([, e]) => e.kind !== 'era' && e.start != null && e.start !== e.end && (begins ? e.start : e.end) === day).map(([p, e]) => {
    const w = e.places.map(x => `[[${x}|${last(x)}]]`), all = w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0]; return { line: `${begins ? 'Begin' : 'End'} [[${p}|${last(p)}]]${all ? ' in ' + all : ''}`, paths: [p, ...e.places] };
  });
  return [...at(false), ...at(true)];
}
