// The characters: what each one's note says of them, and changing it. A note keeps its own way of saying things: only what changes is written.
import { tokensOf, withTokens } from './beasts';
import { WorldDate } from './calendar';
import type { Change } from './edits';
import { written } from './entry';
import { Index, body, last, links, property, target } from './index';
import * as Movement from './movement';
import { NoteDoc, fileName } from './note';
import { homeOf } from './homes';
import { recordAt } from './records';
import { linkTo, setting } from './place';

/** What a character belongs to: the heading its lines are under, other headings and the properties that say the same. */
export const FIELDS = {
  species: { name: 'Species', heads: ['Species'], keys: ['species'] },
  classes: { name: 'Class', heads: ['Class', 'Classes'], keys: ['class', 'classes'] },
  factions: { name: 'Factions', heads: ['Factions', 'Faction'], keys: ['factions', 'faction'] },
  religions: { name: 'Religions', heads: ['Religions', 'Religion'], keys: ['religions', 'religion'] },
  places: { name: 'Places', heads: ['Locations', 'Location', 'Places'], keys: ['locations', 'location', 'places'] },
  campaigns: { name: 'Campaigns', heads: ['Campaigns And One Shots', 'Campaigns'], keys: ['campaigns', 'games'] },
  players: { name: 'Played by', heads: ['Played by', 'Player'], keys: ['player', 'players'] },
} as const;
export type Field = keyof typeof FIELDS;
export const ALL = Object.keys(FIELDS) as Field[];

/** A file or a page on the web. A file goes by its name, and a page by its address. */
export interface Paper { name: string; file?: string; url?: string }
export const SHEETS = { head: 'Character Sheet', folder: 'Worldkeep/Character Sheets', prefix: 'Character Sheet - ' } as const;
/** The heading the stat blocks a character is linked to go under. */
const BLOCKS = 'Stat Block';

export interface Moment { day?: WorldDate; place: string }
/** The property of a character's secondary colour. The primary one is `colour`. */
export const SECOND = 'secondary colour';
/** Lists hold what is written: a link without its brackets, or plain words after a "\n". */
export interface Person extends Record<Field, string[]> {
  path: string; name: string; aliases: string[]; about: string; portrait?: string; colour?: string; /** What its colour blends into. */ second?: string; tokens: string[]; sheets: Paper[];
  /** Notes in the Bestiary with their stat blocks, by path. */
  beasts: string[]; born: Moment; died: Moment;
}
const WORDS = '\n';
export const words = (s: string): string => WORDS + s;
export const isWords = (v: string): boolean => v.startsWith(WORDS);
export const label = (v: string): string => isWords(v) ? v.slice(1) : v.split('|')[1]?.trim() ?? last(target(v));

const PICTURE = /\.(png|jpe?g|webp|gif)$/i, EMBED = /!\[\[([^\]|\n]+)(?:\|[^\]\n]*)?\]\]/g, ONLY = /^\s*!\[\[[^\]]+\]\]\s*$/;
const unquoted = (s: string): string => s.trim().replace(/^(["'])(.*)\1$/, '$2').trim();
const bullet = (l: string): string => l.trim().replace(/^[-*]\s*/, '');

function values(doc: NoteDoc, f: Field): string[] {
  const out: string[] = [], add = (v: string) => { if (v && !out.some(o => label(o).toLowerCase() === label(v).toLowerCase())) out.push(v); };
  for (const h of FIELDS[f].heads) for (const l of (doc.section(h) ?? '').split('\n')) { if (!l.trim() || l.includes('![[')) continue; const all = links(l); if (all.length) all.forEach(add); else if (/^\s*[-*]/.test(l)) add(words(bullet(l))); }
  for (const k of FIELDS[f].keys) for (const v of [...doc.list(k), doc.value(k) ?? '']) { if (/^\[(?!\[)/.test(v)) continue; const all = links(v); if (all.length) all.forEach(add); else if (unquoted(v)) add(words(unquoted(v))); }
  return out;
}
/** The story before the headings, and the pictures and other things shown among it. */
function parts(pre: string): { about: string; shown: string[] } { const l = pre.split('\n'); return { about: l.filter(x => !ONLY.test(x)).join('\n').replace(/\n{3,}/g, '\n\n').trim(), shown: l.filter(x => ONLY.test(x)) }; }
const portraitIn = (doc: NoteDoc): string | undefined => [...doc.preamble.matchAll(EMBED)].map(m => m[1]!.trim()).find(f => PICTURE.test(f)) ?? (doc.value('image') || undefined) ?? [...doc.text.matchAll(EMBED)].map(m => m[1]!.trim()).find(f => /portrait/i.test(f) && PICTURE.test(f));

const SITES: [RegExp, string][] = [[/(^|\.)dndbeyond\.com$/, 'D&D Beyond'], [/(^|\.)roll20\.net$/, 'Roll20'], [/(^|\.)demiplane\.com$/, 'Demiplane'], [/(^|\.)docs\.google\.com$/, 'Google Docs']];
/** An address as it can be opened, or nothing if it isn't one. */
export function address(s: string): string | undefined {
  const t = s.trim(); if (!t || /\s/.test(t)) return undefined;
  try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^/]+\.[^/]+:\d/.test(t) ? t : 'https://' + t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href.replace(/\(/g, '%28').replace(/\)/g, '%29') : undefined; } catch { return undefined; }
}
/** What to call a page when nobody says. */
export function siteName(url: string): string { try { const h = new URL(url).hostname; return SITES.find(([r]) => r.test(h))?.[1] ?? h.replace(/^www\./, ''); } catch { return url; } }

const WEB = /\[([^\]\n]*)\]\((https?:\/\/[^\s)]+)\)|<?(https?:\/\/[^\s<>)\]]+)>?/g;
function papersIn(s: string): Paper[] { return [...s.matchAll(new RegExp(`${EMBED.source}|${WEB.source}`, 'g'))].map(m => m[1] ? { name: last(m[1].trim()), file: m[1].trim() } : { name: m[2]?.trim() || siteName(m[3] ?? m[4]!), url: m[3] ?? m[4]! }); }
/** Sheets under other headings count too, if they are PDFs. */
function papers(doc: NoteDoc): Paper[] {
  const own = papersIn(doc.section(SHEETS.head) ?? ''), other = [doc.preamble, ...doc.sections.filter(s => s.heading.toLowerCase() !== SHEETS.head.toLowerCase()).map(s => s.body)].flatMap(papersIn).filter(p => /\.pdf$/i.test(p.file ?? ''));
  return [...own, ...other.filter(p => !own.some(o => o.file === p.file))];
}
const isBeast = (p: string | undefined, index: Index): p is string => !!p && recordAt(p, index) === 'monster';
const beastsIn = (text: string, index: Index): string[] => [...new Set([...text.matchAll(/\[\[([^\]]+)\]\]/g)].map(m => index.find(m[1]!)).filter((p): p is string => isBeast(p, index)))];
const same = (a: Paper, b: Paper): boolean => a.file === b.file && a.url === b.url;

/** When each character was born, or first appeared, and died, by the days' Span lines. */
export type Lives = Map<string, { born?: Told; died?: Told }>;
interface Told { note: string; day: number; at: string }
export function lives(index: Index): Lives {
  const out: Lives = new Map();
  for (const [note, { n: day }] of index.days) for (const l of Movement.split(index.text(note), 'Span').lines) {
    const s = Movement.life(l, day, index); if (!s) continue; const o = out.get(s.whom) ?? {}, k = s.life === 'dies' ? 'died' : 'born'; out.set(s.whom, o);
    if (!o[k] || k === 'born' && day < o[k]!.day) o[k] = { note, day, at: s.at };
  }
  return out;
}

export function person(path: string, index: Index, all: Lives = lives(index)): Person {
  const text = index.text(path), doc = new NoteDoc(text), l = all.get(path), at = (t?: Told): Moment => ({ day: t && WorldDate.of(t.day), place: t?.at ?? '' }), field = (f: Field) => values(doc, f);
  const colour = (property('colour', text) ?? property('color', text) ?? '').match(/#?([0-9a-f]{6})/i)?.[1], second = (property(SECOND, text) ?? '').match(/#?([0-9a-f]{6})/i)?.[1];
  return {
    path, name: last(path), aliases: doc.list('aliases'), about: parts(doc.preamble).about, portrait: portraitIn(doc), colour: colour && '#' + colour.toLowerCase(), second: second && '#' + second.toLowerCase(), tokens: tokensOf(text), sheets: papers(doc), beasts: beastsIn(doc.text, index), born: at(l?.born), died: at(l?.died),
    species: field('species'), classes: field('classes'), factions: field('factions'), religions: field('religions'), places: field('places'), campaigns: field('campaigns'), players: field('players'),
  };
}
export const people = (index: Index): Person[] => { const all = lives(index); return index.characters.map(p => person(p, index, all)); };
export const nobody = (): Person => ({ path: '', name: '', aliases: [], about: '', tokens: [], sheets: [], beasts: [], born: { place: '' }, died: { place: '' }, species: [], classes: [], factions: [], religions: [], places: [], campaigns: [], players: [] });
/** Whether someone plays them, and they aren't the dungeon master's own. */
export const isPlayed = (p: Person): boolean => p.players.some(v => !/^(npc|dm|gm|none)$/i.test(label(v)));

const shown = (v: string): string => isWords(v) ? v.slice(1) : `[[${v}]]`;
/** Takes out and adds only what changed. A line that says more than the link stays as it is for as long as the link does. */
function relist(doc: NoteDoc, f: Field, was: string[], now: string[]): void {
  const gone = was.filter(v => !now.includes(v)), fresh = now.filter(v => !was.includes(v)); if (!gone.length && !fresh.length) return;
  for (const h of FIELDS[f].heads) {
    const old = doc.section(h); if (old == null) continue;
    const lines = old.split('\n').flatMap(l => {
      if (l.includes('![[')) return [l]; const here = links(l); if (!here.length) return gone.some(v => isWords(v) && /^\s*[-*]/.test(l) && bullet(l) === v.slice(1)) ? [] : [l];
      if (!here.some(x => gone.includes(x))) return [l]; if (here.every(x => gone.includes(x))) return [];
      return [here.filter(x => gone.includes(x)).reduce((t, x) => t.replace(`[[${x}]]`, label(x)), l)];
    });
    if (lines.join('\n') !== old) { if (lines.some(l => l.trim())) doc.setSection(h, lines.join('\n')); else doc.removeSection(h); }
  }
  for (const k of FIELDS[f].keys) {
    const i = doc.front.findIndex(x => x.key === k); if (i < 0) continue; const list = doc.value(k)?.startsWith('[[') ? [] : doc.list(k), of = (v: string) => links(v)[0] ?? words(unquoted(v));
    if (list.length) { const left = list.filter(v => !gone.includes(of(v))); if (left.length !== list.length) doc.setList(k, left); } else if (doc.value(k) && gone.includes(of(doc.value(k)!))) doc.front.splice(i, 1);
  }
  if (!fresh.length) return;
  const add = fresh.map(v => `- ${shown(v)}`), h = FIELDS[f].heads.find(h => doc.section(h) != null);
  if (h) { const l = doc.section(h)!.split('\n'); let at = l.reduce((n, x, i) => /^\s*[-*]\s/.test(x) ? i + 1 : n, 0); l.splice(at, 0, ...add); doc.setSection(h, l.join('\n').replace(/\n*$/, '\n')); return; }
  place(doc, FIELDS[f].heads[0], add.join('\n') + '\n');
}
/** The order the headings of a character's note come in. */
const ORDER: string[] = [...ALL.map(f => FIELDS[f].heads[0] as string), SHEETS.head, BLOCKS, 'Tokens'];
/** Puts in a heading that isn't there yet, after those it follows. */
function place(doc: NoteDoc, h: string, text: string): void {
  const before = ORDER.slice(0, ORDER.indexOf(h)).reverse().find(x => doc.section(x) != null); if (!doc.preamble.endsWith('\n') && doc.preamble) doc.preamble += '\n';
  if (before) { const old = doc.section(before)!; if (!old.endsWith('\n')) doc.setSection(before, old + '\n'); doc.setSection(h, text, before); } else doc.setAtEnd(h, text);
}
const written1 = (p: Paper): string => p.file ? `![[${p.file}]]` : `- [${(p.name || siteName(p.url!)).replace(/[[\]\n]/g, '')}](${p.url})`;
function repaper(doc: NoteDoc, was: Paper[], now: Paper[]): void {
  const gone = was.filter(p => !now.some(o => same(o, p) && o.name === p.name)), fresh = now.filter(p => !was.some(o => same(o, p) && o.name === p.name)); if (!gone.length && !fresh.length) return;
  const strip = (s: string) => s.split('\n').flatMap(l => { const here = papersIn(l); if (!here.some(x => gone.some(g => same(g, x)))) return [l]; let t = l; for (const m of [...l.matchAll(new RegExp(`${EMBED.source}|${WEB.source}`, 'g'))]) if (gone.some(g => same(g, papersIn(m[0])[0]!))) t = t.replace(m[0], ''); return bullet(t) ? [t] : []; }).join('\n');
  doc.preamble = strip(doc.preamble); for (const s of [...doc.sections]) { const t = strip(s.body); if (t === s.body) continue; s.body = t; if (!t.trim() && s.heading.toLowerCase() === SHEETS.head.toLowerCase()) doc.removeSection(s.heading); }
  if (!fresh.length) return; const add = fresh.map(written1).join('\n') + '\n', old = doc.section(SHEETS.head);
  if (old == null) place(doc, SHEETS.head, add); else doc.setSection(SHEETS.head, old.trimEnd() + (old.trim() ? '\n' : '') + add);
}
function rebeast(doc: NoteDoc, was: string[], now: string[], index: Index): void {
  const gone = was.filter(p => !now.includes(p)), fresh = now.filter(p => !was.includes(p)); if (!gone.length && !fresh.length) return;
  const strip = (s: string) => s.split('\n').flatMap(l => { let t = l; for (const m of l.matchAll(/!?\[\[([^\]]+)\]\]/g)) if (gone.includes(index.find(m[1]!) ?? '')) t = t.replace(m[0], ''); return t === l || bullet(t) ? [t] : []; }).join('\n');
  if (gone.length) { doc.preamble = strip(doc.preamble); for (const s of [...doc.sections]) { const t = strip(s.body); if (t === s.body) continue; s.body = t; if (!t.trim() && s.heading.toLowerCase() === BLOCKS.toLowerCase()) doc.removeSection(s.heading); } }
  if (!fresh.length) return; const add = fresh.map(p => `![[${index.find(last(p)) === p ? last(p) : p}#Stat Block]]`).join('\n') + '\n', old = doc.section(BLOCKS);
  if (old == null) place(doc, BLOCKS, add); else doc.setSection(BLOCKS, old.trimEnd() + (old.trim() ? '\n' : '') + add);
}
function repictured(doc: NoteDoc, was: string | undefined, now: string | undefined): void {
  if (was === now) return; const key = doc.front.find(f => f.key === 'image');
  if (key) { if (now) doc.set('image', last(now)); else doc.front.splice(doc.front.indexOf(key), 1); }
  let done = false; const swap = (s: string) => was ? s.split('\n').flatMap(l => { if (done || !l.includes(`![[${was}`)) return [l]; done = true; const t = now ? l.replace(`![[${was}`, `![[${now}`) : l.replace(new RegExp(EMBED.source), ''); return t.trim() ? [t] : []; }).join('\n') : s;
  doc.preamble = swap(doc.preamble); for (const s of doc.sections) s.body = swap(s.body);
  if (now && !done) doc.preamble = (doc.preamble.trimEnd() + `\n\n![[${now}]]\n`).replace(/^\n+/, '') + (doc.sections.length ? '\n' : '');
}

/** A character's note with what changed. `text` is empty for a new one. */
export function rewritten(text: string, was: Person, now: Person, index: Index): string {
  let t = text; if (!was.path) t = setting('type', 'character', t || '');
  if (now.colour !== was.colour) t = setting(property('colour', t) == null && property('color', t) != null ? 'color' : 'colour', now.colour ? `"${now.colour}"` : '', t);
  if (now.second !== was.second) t = setting(SECOND, now.second ? `"${now.second}"` : '', t);
  if (was.path && !['about', 'portrait', ...ALL, 'sheets', 'beasts', 'aliases'].some(k => JSON.stringify(was[k as Field]) !== JSON.stringify(now[k as Field]))) return withTokens(t, now.tokens);
  const doc = new NoteDoc(t);
  if (now.about.trim() !== was.about) { const { shown } = parts(doc.preamble); doc.preamble = [now.about.trim(), shown.join('\n')].filter(Boolean).join('\n\n') + '\n' + (doc.sections.length ? '\n' : ''); }
  repictured(doc, was.portrait, now.portrait); for (const f of ALL) relist(doc, f, was[f], now[f]); repaper(doc, was.sheets, now.sheets); rebeast(doc, was.beasts, now.beasts, index);
  if (JSON.stringify(was.aliases) !== JSON.stringify(now.aliases)) doc.setList('aliases', now.aliases);
  return withTokens(doc.text, now.tokens);
}

/** Where a new character's note goes: with most of the others. */
export function home(index: Index): string { return homeOf('characters', () => usual(index)); }
function usual(index: Index): string {
  const count = new Map<string, number>(); for (const p of index.characters) { const f = p.slice(0, p.lastIndexOf('/') + 1); count.set(f, (count.get(f) ?? 0) + 1); }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Characters/';
}
const LIFE = { born: { say: 'is born', dates: /^\W*(born|birth|date of birth)\b/i }, died: { say: 'dies', dates: /^\W*(dies|died|death)\b/i } } as const;

/** The changes to the notes for all but the name, which Obsidian itself changes first. `path` is where the note is by now. `told` is what may still need a look. */
export function changes(was: Person, now: Person, path: string, index: Index): { changes: Change[]; told: string[] } {
  const texts = new Map<string, string | undefined>(), told: string[] = [], read = (p: string) => texts.has(p) ? texts.get(p) ?? '' : index.text(p); let own = rewritten(index.text(path), was, now, index);
  const after = index.with([{ path: path + '.md', after: own }]), link = after.find(last(path)) === path ? last(path) : `${path}|${last(path)}`;
  for (const k of ['born', 'died'] as const) {
    const a = was[k], b = now[k]; if (a.day?.number === b.day?.number && (a.place === b.place || !b.day)) continue; let said = '';
    if (a.day) for (const [note, d] of index.days) {
      if (d.n !== a.day.number) continue; let inside = false; const lines: string[] = [], out = read(note).split('\n').filter(l => { if (/^#+\s/.test(l)) inside = /^#+\s+Span:?\s*$/i.test(l); const s = inside ? Movement.life(l.trim(), d.n, index) : undefined; if (s?.whom !== was.path || (s.life === 'dies') !== (k === 'died')) return true; lines.push(l); return false; }); if (!lines.length) continue;
      // Someone who only "appears" goes on doing so on the new day.
      if (/\]\] +appears?\b/i.test(lines[0]!)) said = 'appears';
      if (b.day && b.day.number === a.day.number) { const at = read(note).split('\n').indexOf(lines[0]!); out.splice(at, 0, line(link, said || LIFE[k].say, b.place)); texts.set(note, out.join('\n')); continue; }
      const kept = out.filter((l, i) => !/^#+\s+Span:?\s*$/i.test(l) || !(out.slice(i + 1).find(x => x.trim())?.startsWith('#') ?? true)).join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
      if (links(body(kept)).some(l => index.find(l) === was.path)) told.push(`${a.day.title} still speaks of ${now.name.trim() || was.name}`);
      texts.set(note, body(kept) || index.all.some(q => q !== note && links(read(q)).some(l => index.find(l) === note)) ? kept : undefined);
    }
    if (b.day && b.day.number !== a.day?.number) { const c = written(`## Span\n${line(link, said || LIFE[k].say, b.place)}`, b.day, [], '', after), note = c.path.slice(0, -3), c2 = texts.has(note) ? written(`## Span\n${line(link, said || LIFE[k].say, b.place)}`, b.day, [], '', after, read(note)) : c; texts.set(note, c2.after); }
    // Their own note may give the day too.
    const doc = new NoteDoc(own), dates = doc.section('Dates');
    if (dates && a.day) { const lines = dates.split('\n').flatMap(l => { const d = links(l).find(x => index.dayOf(x) === a.day!.number); return !d || !LIFE[k].dates.test(l) ? [l] : b.day ? [l.replace(`[[${d}]]`, `[[${linkTo(b.day, index)}]]`)] : []; }); if (lines.join('\n') !== dates) { if (lines.some(l => l.trim())) doc.setSection('Dates', lines.join('\n')); else doc.removeSection('Dates'); own = doc.text; } }
  }
  texts.set(path, own);
  return { changes: [...texts].map(([p, t]) => ({ path: p + '.md', before: index.has(p) ? index.text(p) : undefined, after: t })), told: [...new Set(told)] };
}
const line = (link: string, say: string, place: string): string => `- [[${link}]] ${say}${place ? ` in [[${place}]]` : ''}`;

export function wrong(now: Person, was: Person, index: Index, named: (name: string, but?: string) => string | undefined): string | undefined {
  const name = now.name.trim().normalize('NFC'); if (name !== was.name || !was.path) { const why = named(name, was.name); if (why) return why; }
  for (const m of [now.born, now.died]) { if (m.day?.problem) return m.day.problem; if (m.place && !index.isPlace(index.find(m.place) ?? '')) return `${label(m.place)} isn’t a place in the vault.`; }
  return now.born.day && now.died.day && now.died.day.number < now.born.day.number && (now.born.day.number !== was.born.day?.number || now.died.day.number !== was.died.day?.number) ? 'They can’t die before they are born.' : undefined;
}
/** A name for a file that is taken in: "Character Sheet - Hoodwink.pdf", and "… 2" if there is one. */
export function freeName(k: 'sheet' | 'portrait', who: string, ending: string, files: string[]): string {
  const taken = new Set(files.map(f => last(f).toLowerCase())), old = files.some(f => last(f).startsWith('Image - Portrait - ')), base = (k === 'portrait' ? old ? 'Image - Portrait - ' : 'Portrait - ' : SHEETS.prefix) + (fileName(who) || 'New');
  let n = `${base}.${ending}`; for (let i = 2; taken.has(n.toLowerCase()); i++) n = `${base} ${i}.${ending}`; return n;
}
/** Where portraits are kept: with most of the others. */
export function portraitHome(all: Person[], index: Index): string {
  const count = new Map<string, number>(); for (const p of all) { const f = p.portrait && index.files.find(f => last(f).toLowerCase() === last(p.portrait!).toLowerCase()); if (f) { const d = f.slice(0, f.lastIndexOf('/')); count.set(d, (count.get(d) ?? 0) + 1); } }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Worldkeep/Portraits';
}
