// Campaigns and one shots: what each one's note says, and changing it. The list of its sessions is written by sessions.ts.
import { folderOf } from './atlas';
import { homeOf, most } from './homes';
import { person } from './characters';
import type { Change } from './edits';
import { Index, last, links } from './index';
import { NoteDoc, natural } from './note';
import { setting } from './place';
import { parts, retold } from './things';

/** `text` is what stands before the headings, without the picture. Lists hold links without their brackets. `rest` is what is under headings of one's own. */
export interface Campaign { path: string; name: string; one: boolean; picture?: string; text: string; characters: string[]; npcs: string[]; players: string[]; rest: string }
export const LISTS = { characters: ['Player Characters', 'Characters'], npcs: ['Prominent NPCs', 'NPCs'], players: ['Players'] } as const;
export type List = keyof typeof LISTS;
export const ALL = Object.keys(LISTS) as List[];
const OWN = new Set([...ALL.flatMap(k => LISTS[k] as readonly string[]), 'Sessions'].map(h => h.toLowerCase()));
export const nothing = (one = false): Campaign => ({ path: '', name: '', one, text: '', characters: [], npcs: [], players: [], rest: '' });

export function campaign(path: string, index: Index): Campaign {
  const doc = new NoteDoc(index.text(path)), { picture, text } = parts(doc.preamble), seen = new Set<string>();
  // Someone who is under two headings is in the first of them.
  const list = (k: List) => LISTS[k].flatMap(h => links(doc.section(h) ?? '')).filter(l => { const p = `${k === 'players'} ${index.find(l) ?? l}`; return !seen.has(p) && !!seen.add(p); });
  return { path, name: last(path), one: index.isOneShot(path), picture, text, characters: list('characters'), npcs: list('npcs'), players: list('players'), rest: doc.sections.filter(s => !OWN.has(s.heading.toLowerCase())).map(s => `## ${s.heading}\n${s.body.trim()}`).join('\n\n') };
}
export const campaigns = (index: Index): Campaign[] => index.campaigns.map(p => campaign(p, index)).sort((a, b) => natural(a.name, b.name));

const SHOWN = /^\s*!\[\[[^\]]+\]\]\s*$/;
function relist(doc: NoteDoc, k: List, was: string[], now: string[], index: Index): void {
  const gone = was.filter(v => !now.includes(v)), fresh = now.filter(v => !was.includes(v));
  for (const h of LISTS[k]) {
    const old = doc.section(h); if (old == null || !gone.length) continue; const out: string[] = []; let off = false;
    for (const l of old.split('\n')) {
      // Their portrait and the blank line under it go with them.
      if (off && (SHOWN.test(l) || !l.trim())) { if (!l.trim()) off = false; continue; } off = false; const here = links(l);
      if (here.length && here.every(x => gone.includes(x))) { off = true; continue; } out.push(here.filter(x => gone.includes(x)).reduce((t, x) => t.replace(`[[${x}]]`, x.split('|')[1] ?? last(x)), l));
    }
    const text = out.join('\n'); if (text === old) continue; if (text.trim()) doc.setSection(h, text); else doc.removeSection(h);
  }
  if (!fresh.length) return; const h = LISTS[k].find(h => doc.section(h) != null), bullets = k === 'players', old = (h ? doc.section(h)! : '').replace(/^- none *\n?/im, '');
  const add = fresh.map(v => { const p = index.find(v), face = !bullets && p ? person(p, index, new Map()).portrait : undefined; return bullets ? `- [[${v}]]` : `[[${v}]]${face ? `\n![[${last(face)}|80]]` : ''}`; }).join(bullets ? '\n' : '\n\n');
  if (h) {
    if (bullets) { const l = old.split('\n'), at = l.reduce((n, x, i) => /^\s*[-*]\s/.test(x) ? i + 1 : n, 0); l.splice(at, 0, add); doc.setSection(h, l.join('\n').replace(/\n*$/, m => m || '\n')); }
    else doc.setSection(h, (old.trim() ? old.trimEnd() + '\n\n' : '') + add + '\n\n');
    return;
  }
  // A new list goes after the ones it follows, and before the sessions.
  const heads = ALL.slice(0, ALL.indexOf(k)).flatMap(x => [...LISTS[x]].map(y => y.toLowerCase())), names = doc.sections.map(s => s.heading.toLowerCase()), after = names.reduce((n, x, i) => heads.includes(x) ? i + 1 : n, -1), later = names.findIndex(x => x === 'sessions' || ALL.slice(ALL.indexOf(k) + 1).some(y => LISTS[y].some(z => z.toLowerCase() === x))), at = after >= 0 ? after : later >= 0 ? later : names.length;
  if (at) { const s = doc.sections[at - 1]!; s.body = s.body.trimEnd() + '\n\n'; } else if (doc.preamble.trim()) doc.preamble = doc.preamble.trimEnd() + '\n\n'; doc.sections.splice(at, 0, { heading: LISTS[k][0], body: add + '\n' + (at < names.length ? '\n' : '') });
}
/** The note with what changed. `text` is empty for a new one. */
export function rewritten(text: string, was: Campaign, now: Campaign, index: Index): string {
  let t = !was.path || was.one !== now.one ? setting('type', now.one ? 'one shot' : 'campaign', text) : text; const lists = ALL.filter(k => JSON.stringify(was[k]) !== JSON.stringify(now[k])), told = now.text.trim() !== was.text || now.picture !== was.picture;
  if (!lists.length && !told) return t; const doc = new NoteDoc(t);
  if (told) { const gap = /\n\n$/.test(doc.preamble) ? '\n' : ''; doc.preamble = retold(doc.preamble, was, now).replace(/^\n$/, '') + (doc.sections.length ? gap : ''); }
  for (const k of lists) relist(doc, k, was[k], now[k], index); return doc.text;
}

/** How the next one's name begins, if all of them are numbered: "Campaign 08 - ". */
export function nextName(all: Campaign[], one: boolean): string {
  const m = all.filter(c => c.one === one).map(c => c.name.match(/^(\D*)(\d+) - /)); if (!m.length || m.some(x => !x)) return '';
  const top = m.reduce((a, b) => +b![2]! > +a![2]! ? b : a)!; return `${top[1]}${String(+top[2]! + 1).padStart(top[2]!.length, '0')} - `;
}
/** "6. The Waste" for "Campaign 06 - The Waste". */
export const short = (name: string): string => name.replace(/^(?:Campaign|One Shot) 0*(\d+) - /, '$1. ');
/** The folder that campaigns are in. Each has one of its own there, with its note and its sessions. */
export const campaignHome = (index: Index): string => homeOf('campaigns', () => most(index.campaigns.map(folderOf), 'Campaigns/'));
export const newPlayer = (name: string, index: Index): Change => ({ path: `${homeOf('players', () => most(index.players, 'Players/'))}${name}.md`, after: '---\ntype: player\n---\n' });
