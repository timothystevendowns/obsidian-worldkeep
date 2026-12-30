// A monster's stats, kept in its Bestiary note as an HTML block that Obsidian and Obsidian Publish both draw, and the tokens shown under it.
import { TOKENS } from './assets';
import { BREAK, last, trim } from './index';
import { NoteDoc, fileName, natural } from './note';
import { Kind, challenge, worth } from './records';

export interface Field { label: string; value: string }
export interface Entry { name: string; text: string }
export interface Section { name: string; entries: Entry[] }
/** `abilities` holds a score, modifier and save for each of ABILITIES, or nothing. */
export interface Block { name: string; meta: string; fields: Field[]; abilities: number[][]; sections: Section[] }
export const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
export const STATS = ['AC', 'Initiative', 'HP', 'Speed', 'Skills', 'Resistances', 'Vulnerabilities', 'Immunities', 'Condition Immunities', 'Gear', 'Senses', 'Languages', 'CR'];
export const PARTS = ['Traits', 'Actions', 'Bonus Actions', 'Reactions', 'Legendary Actions', 'Lair Actions', 'Spellcasting'];
export const modifier = (score: number): number => Math.floor((score - 10) / 2);

/** The challenge rating line for an amount of XP. */
export const rating = (xp: number): string => challenge(xp) ? `${challenge(xp)} (XP ${xp})` : `(XP ${xp})`;
export const blank = (name: string, xp?: number): Block => ({
  name, meta: 'Medium Humanoid, Neutral', abilities: ABILITIES.map(() => [10, 0, 0]), sections: [{ name: 'Actions', entries: [{ name: '', text: '' }] }],
  fields: [['AC', '10'], ['Initiative', '+0 (10)'], ['HP', ''], ['Speed', '30 ft.'], ['Senses', 'Passive Perception 10'], ['Languages', 'Common'], ['CR', xp == null ? '' : rating(xp)]].map(([label, value]) => ({ label: label!, value: value! })),
});
/** The XP named on the challenge rating line, such as 700 in "3 (XP 700; PB +2)" or "3 (700 XP)". */
export function xpOf(b: Block): number | undefined { const v = b.fields.find(f => f.label === 'CR')?.value ?? '', m = (v.match(/XP ([\d,]+)/) ?? v.match(/([\d,]+) XP/))?.[1]?.replaceAll(',', ''); return m ? +m : undefined; }

// The words that lead to the rules glossary on D&D Beyond

const PAGE = 'https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary#', group = (end: string, ...w: string[]) => w.map(x => [x, x.replaceAll(' ', '') + end] as const);
/** Each word and where its entry is on the page. */
const WORDS = new Map<string, string>([
  ...group('Action', 'Attack', 'Dash', 'Disengage', 'Dodge', 'Help', 'Hide'), ...group('AreaofEffect', 'Cone', 'Cube', 'Cylinder', 'Emanation', 'Line', 'Sphere'), ...group('Attitude', 'Friendly', 'Hostile', 'Indifferent'),
  ...group('Condition', 'Blinded', 'Charmed', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious'),
  ...group('Hazard', 'Burning', 'Dehydration', 'Falling', 'Malnutrition', 'Suffocation'),
  ...group('', 'Attunement', 'Blindsight', 'Bloodied', 'Bright Light', 'Burrow Speed', 'Climbing', 'Concentration', 'Cover', 'Crawling', 'Critical Hit', 'Curses', 'Damage Types', 'Darkness', 'Darkvision', 'Dead', 'Difficult Terrain', 'Dim Light', 'Disadvantage', 'Expertise', 'Flying', 'Grappling', 'Hazard', 'Heavily Obscured', 'Heroic Inspiration', 'Hover', 'Illusions', 'Immunity', 'Lightly Obscured', 'Long Rest', 'Magical Effect', 'Reach', 'Resistance', 'Stable', 'Surprise', 'Swimming', 'Tremorsense', 'Truesight'),
]);
/** How a stat block says some of them. */
const FORMS: Record<string, string> = { Fly: 'Flying', Swim: 'Swimming', Climb: 'Climbing', Burrow: 'Burrow Speed', fly: 'Flying', swim: 'Swimming', climb: 'Climbing', burrow: 'Burrow Speed', hover: 'Hover', reach: 'Reach', Resistances: 'Resistance', Immunities: 'Immunity', 'Condition Immunities': 'Immunity' };
/** Names of spells, traits and armor that hold one of the words but don't mean it. */
const NAMES = ['Hide Armor', 'Legendary Resistance', 'Magic Resistance', 'Speak with Dead', 'Toll the Dead', 'Animate Dead', 'Vitriolic Sphere', 'Flaming Sphere', 'Resilient Sphere', 'Freezing Sphere', 'Watery Sphere', 'Cone of Cold', 'Ooze Cube'];
const longest = (l: string[]): string => l.sort((a, b) => b.length - a.length).join('|');
const FIND = new RegExp(`(^|[^\\p{L}\\p{N}_])(${longest(NAMES)}|(?:[Ff]ly|[Ss]wim|[Cc]limb|[Bb]urrow)(?= \\d)|Attack(?= action)|hover(?=\\))|reach(?= \\d)|${longest([...WORDS.keys()].filter(w => w !== 'Attack'))})(?![\\p{L}\\p{N}_])`, 'gu');
const rule = (word: string, shown: string): string => WORDS.has(word) ? `<a href="${PAGE}${WORDS.get(word)}" target="_blank">${shown}</a>` : shown;
/** A line of a stat block, already safe to put in a page, with each of the words linked the first time it comes up. */
function ruled(s: string): string { const seen = new Set<string>(); return s.replace(FIND, (all, before: string, shown: string) => { const w = FORMS[shown] ?? shown; if (!WORDS.has(w) || seen.has(w)) return all; seen.add(w); return before + rule(w, shown); }); }

// Writing

const signed = (n: number): string => n < 0 ? `−${-n}` : `+${n}`;
/** Line breaks would end the HTML block in Obsidian, so they become spaces. */
const safe = (s: string): string => trim(s.split(BREAK).join(' ')).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The words the rulebooks set in italics. */
const italics = (s: string): string => s.replace(/(?:Melee or Ranged|Melee|Ranged) (?:Weapon |Spell )?Attack(?: Roll)?:|\b(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw:|\b(?:Failure or Success|First Failure|Second Failure|Failure|Success|Hit|Trigger|Response|Fizzle):/g, m => `<i>${m}</i>`);

export function html(b: Block): string {
  const out = ['<div class="sb"><div class="sb-in">', `<div class="sb-name">${safe(b.name)}</div>`, '<div class="sb-cols">']; if (b.meta) out.push(`<div class="sb-meta">${safe(b.meta)}</div>`);
  const below = STATS.slice(4), kept = b.fields.filter(f => trim(f.value));
  const line = (...f: Field[]) => `<div class="sb-line">${f.map(x => (x.label ? `<b>${rule(FORMS[x.label] ?? '', safe(x.label))}</b> ` : '') + ruled(safe(x.value))).join(' ')}</div>`;
  const top = kept.filter(f => !below.includes(f.label)), a = top.findIndex(f => f.label === 'AC'), n = top[a + 1];
  if (a >= 0 && n?.label === 'Initiative' && top[a]!.value.length + n.value.length < 40) out.push(...top.slice(0, a).map(f => line(f)), line(top[a]!, n), ...top.slice(a + 2).map(f => line(f))); else out.push(...top.map(f => line(f)));
  if (b.abilities.length === 6) {
    const head = '<div class="sb-row sb-head"><span></span><span></span><span>MOD</span><span>SAVE</span></div>'; out.push('<div class="sb-abilities">', head, head);
    for (const i of [0, 3, 1, 4, 2, 5]) { const [s, m, v] = b.abilities[i] as [number, number, number]; out.push(`<div class="sb-row ${i < 3 ? 'sb-phys' : 'sb-ment'}"><span>${ABILITIES[i]}</span><span>${s}</span><span>${signed(m)}</span><span>${signed(v)}</span></div>`); }
    out.push('</div>');
  }
  out.push(...kept.filter(f => below.includes(f.label)).map(f => line(f)));
  for (const s of b.sections) {
    const lines = s.entries.filter(e => e.name || e.text).map(e => `<div class="sb-entry">${e.name ? `<b>${safe(e.name)}${/[!?.]$/.test(e.name) ? '' : '.'}</b> ` : ''}${ruled(italics(safe(e.text)))}</div>`); if (!lines.length) continue;
    out.push(`<div class="sb-keep"><div class="sb-h">${safe(s.name)}</div>`, lines[0] + '</div>', ...lines.slice(1));
  }
  out.push('</div></div></div>'); return out.join('\n');
}

// Reading

interface Node { tag: string; cls: string[]; kids: (Node | string)[] }
const plain = (s: string): string => s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()]!);
/** A block's parts, or nothing if a tag is left open. */
function tree(s: string): Node | undefined {
  const top: Node = { tag: '', cls: [], kids: [] }, open = [top];
  for (const m of s.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:[^<>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)|</g)) {
    const at = open[open.length - 1]!; if (m[5] != null) { at.kids.push(plain(m[5])); continue; } if (!m[2]) return undefined;
    if (m[1]) { if (open.pop()!.tag !== m[2] || !open.length) return undefined; continue; }
    const n: Node = { tag: m[2], cls: (m[3]!.match(/\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/) ?? []).slice(1).filter(Boolean).join(' ').split(' '), kids: [] }; at.kids.push(n); if (!m[4]) open.push(n);
  }
  const all = top.kids.filter((k): k is Node => typeof k !== 'string'); return open.length === 1 && all.length === 1 && top.kids.every(k => typeof k !== 'string' || !k.trim()) ? all[0] : undefined;
}
const words = (n: Node | string): string => typeof n === 'string' ? n : n.kids.map(words).join(''), neat = (s: string): string => s.split(/\s+/).filter(Boolean).join(' ');

/** Reads a block written here. Gives nothing for one it can't read in full. */
export function read(text: string): Block | undefined {
  const root = tree(text.trim()); if (!root) return undefined;
  const b: Block = { name: '', meta: '', fields: [], abilities: [], sections: [] }, scores = new Map<string, number[]>(); let ok = true;
  const walk = (e: Node): void => {
    const has = (c: string) => e.cls.includes(c), t = neat(words(e)), kids = e.kids.filter((k): k is Node => typeof k !== 'string');
    if (has('sb-name')) b.name = t; else if (has('sb-meta')) b.meta = t; else if (has('sb-h')) b.sections.push({ name: t, entries: [] });
    else if (has('sb-row')) { if (has('sb-head')) return; const v = kids.map(k => neat(words(k))), n = v.slice(1).map(x => x.replaceAll('−', '-')).filter(x => /^[+-]?\d+$/.test(x)).map(Number); if (v.length === 4 && n.length === 3) scores.set(v[0]!, n); else ok = false; }
    else if (has('sb-line')) {
      let label = '', value = '', any = false; const flush = () => { if (any) b.fields.push({ label, value: neat(value) }); value = ''; };
      for (const k of e.kids) { if (typeof k !== 'string' && k.tag === 'b') { flush(); label = neat(words(k)); } else value += words(k); any = true; } flush();
    } else if (has('sb-entry')) {
      const s = b.sections[b.sections.length - 1]; if (!s) { ok = false; return; } const [one, ...rest] = e.kids, bold = one != null && typeof one !== 'string' && one.tag === 'b';
      s.entries.push({ name: bold ? neat(words(one)).replace(/\.$/, '') : '', text: neat((bold ? rest : e.kids).map(words).join('')) });
    } else if (['sb', 'sb-in', 'sb-cols', 'sb-abilities', 'sb-keep'].some(has)) kids.forEach(walk); else ok = false;
  };
  walk(root); if (scores.size) { b.abilities = ABILITIES.flatMap(a => scores.has(a) ? [scores.get(a)!] : []); ok &&= b.abilities.length === 6; } return ok && b.name ? b : undefined;
}

// In a note

/** The parts of a "Stat Block" section, as written. A blank line always ends a block. */
const chunks = (s: string): string[] => s.split('\n\n'), isBlock = (c: string): boolean => c.trim().startsWith('<div class="sb"');
export const blocks = (text: string): string[] => chunks(new NoteDoc(text).section('Stat Block') ?? '').filter(isBlock);
const xpIn = (doc: NoteDoc): number | undefined => { const v = doc.value('xp'); return v && /^[+-]?\d+$/.test(v) ? +v : undefined; };

export function withXP(text: string, xp: number, kind: Kind): string {
  const doc = new NoteDoc(text), old = xpIn(doc); doc.set('xp', String(xp)); if (old != null) doc.preamble = doc.preamble.replaceAll(worth(old, kind), worth(xp, kind)); return doc.text;
}
/** Replaces one of the note's stat blocks, or adds one. Changing the XP on the first changes what the monster is worth. */
export function withBlock(text: string, b: Block, index?: number): string {
  const doc = new NoteDoc(text), xp = xpIn(doc); let parts = chunks((doc.section('Stat Block') ?? '').replace(/^\n+|\n+$/g, '')), old: Block | undefined; const at = parts.flatMap((c, i) => isBlock(c) ? [i] : []);
  if (index != null && at[index] != null) { old = read(parts[at[index]!]!); parts[at[index]!] = html(b); } else parts = [...parts.filter(c => c && !c.startsWith('![[Image - Stat Block')), html(b)];
  const body = parts.join('\n\n') + '\n';
  if (doc.section('Stat Block') != null) doc.setAtEnd('Stat Block', body);
  else {
    if (xp != null) doc.preamble = doc.preamble.replaceAll(worth(xp, 'monster') + '\n', ''); if (doc.preamble) doc.preamble = doc.preamble.replace(/^\n+|\n+$/g, '') + '\n\n';
    doc.sections.unshift({ heading: 'Stat Block', body: body + (doc.sections.length ? '\n' : '') });
  }
  const now = xpOf(b); if (!index && now != null && now !== (old && xpOf(old))) doc.set('xp', String(now)); return doc.text;
}

// Tokens

const PREFIX = 'Image - Token - ', EMBED = /!\[\[([^\]|\n]+)(?:\|[^\]\n]*)?\]\]/g, fileOf = (link: string): string => last(link).trim();
/** "Goblin 01" for "Image - Token - Goblin 01.png". */
export const tokenTitle = (file: string): string => { const n = file.replace(/\.[^.]*$/, ''); return n.startsWith(PREFIX) ? n.slice(PREFIX.length) : n; };
/** The file names of every token. */
export const tokenFiles = (files: string[]): string[] => files.filter(f => f.startsWith(TOKENS + '/') && !f.slice(TOKENS.length + 1).includes('/') && /\.(png|jpe?g|webp|gif)$/i.test(f)).map(last).sort((a, b) => natural(tokenTitle(a), tokenTitle(b)));
const nameWords = (s: string): Set<string> => new Set(s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(w => w && !['the', 'of', 'a', 'copy', 'token'].includes(w)));
/** Tokens whose name goes with the beast's: "Goblin 01" and "Goblin King" for a goblin, "Knight" for a Knight of Serah. */
export function suggested(beast: string, all: string[]): string[] {
  const b = nameWords(beast), within = (x: Set<string>, y: Set<string>) => [...x].every(w => y.has(w)); return b.size ? all.filter(f => { const t = nameWords(tokenTitle(f)); return t.size > 0 && (within(t, b) || within(b, t)); }) : [];
}
/** "Rat", then "Rat 2" if there is one already, whatever kind of picture it is. */
export function freeToken(name: string, ending: string, all: string[]): string { const n = fileName(name.trim()), taken = new Set(all.map(f => tokenTitle(f).toLowerCase())); let t = n; for (let i = 2; taken.has(t.toLowerCase()); i++) t = `${n} ${i}`; return `${PREFIX}${t}.${ending}`; }
export const tokensOf = (text: string): string[] => [...(new NoteDoc(text).section('Tokens') ?? '').matchAll(EMBED)].map(m => fileOf(m[1]!));
/** Shows exactly these tokens on the beast's note, under the stat block. Anything else written there stays. */
export function withTokens(text: string, files: string[]): string {
  const doc = new NoteDoc(text), had = tokensOf(text); if (had.join('\n') === files.join('\n')) return text;
  const lines = (doc.section('Tokens') ?? '').split('\n').flatMap(l => { const left = l.replace(EMBED, (m, f: string) => files.includes(fileOf(f)) ? m : ''); return left === l || left.trim() ? [left] : []; });
  while (lines.length && !lines[lines.length - 1]!.trim()) lines.pop(); lines.push(...files.filter(f => !had.includes(f)).map(f => `![[${f}]]`));
  if (!lines.some(l => l.trim())) { doc.removeSection('Tokens'); return doc.text; }
  doc.setSection('Tokens', lines.join('\n') + '\n', 'Stat Block');
  // The stat block is HTML, which only ends at a blank line; without one the heading would be part of it.
  const i = doc.sections.findIndex(s => s.heading.toLowerCase() === 'tokens'), spaced = (s: string) => s.trimEnd() ? s.trimEnd() + '\n\n' : s;
  if (i > 0) doc.sections[i - 1]!.body = spaced(doc.sections[i - 1]!.body); else doc.preamble = spaced(doc.preamble); if (i < doc.sections.length - 1) doc.sections[i]!.body += '\n'; return doc.text;
}
