// Sessions from the XP tab of the old spreadsheet, saved as CSV.
import type { Change } from './edits';
import { Index, Problem } from './index';
import { OTHERS, Session, afterwards, byDate, nextNumber, played, sessionFile, sessionHome, write } from './sessions';

/** Short names used in the spreadsheet, and the character notes they mean. */
const NAMES: Record<string, string> = { K: 'KD6-3.7', Grimn: 'Toto Grimn', Sorin: 'Soren', 'Ra-Zikou': 'Ra-Zekou', Ren: 'Staiger Ren', Wix: 'Wixton Quillbit', Bryn: 'Brynn', Mimin: 'Mimmin Flickerboot', Jamus: 'Jamus Mothsoul', Tes: 'Tess', KX14: 'KX14-11.0 (Spoons)', "Sai'elon": 'Sai’elon' };
export function csv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], field = '', quoted = false; text = text.replaceAll('\r\n', '\n');
  for (let i = 0; i < text.length; i++) { const c = text[i]!; if (quoted) { if (c !== '"') field += c; else if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else if (c === '"') quoted = true; else if (c === ',') { row.push(field); field = ''; } else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; } else field += c; }
  if (field || row.length) rows.push([...row, field]); return rows;
}
export function sessions(text: string): Session[] {
  const rows = csv(text), head = (rows[0] ?? []).map(h => h.trim()), whole = (s: string) => /^[+-]?\d+$/.test(s) ? +s : undefined;
  if (head.length <= 10 || head.slice(0, 10).join() !== 'Session,Date,Game,Session Title,Item,Number,XP,Total,XP Per PC,PC Count') throw new Problem('This isn’t the XP tab of the spreadsheet: its columns are different.');
  const names = head.slice(10).map(h => h === 'Other' ? OTHERS : h), found = new Map<number, { s: Session; present: Set<string> }>();
  rows.slice(1).forEach((r, i) => {
    const n = whole(r[0]!); if (n == null) return;   // blank and totals rows
    const number = whole(r[5] ?? ''), xp = whole((r[6] ?? '').replaceAll(',', '')); if (r.length !== head.length || number == null || xp == null) throw new Problem(`Row ${i + 2} of the CSV can’t be read. Nothing was imported.`);
    const who = names.filter((_, k) => r[10 + k]!.toUpperCase() === 'Y'), f = found.get(n) ?? { s: { number: n, date: r[1]!, campaign: r[2]!, title: r[3]!, characters: [], awards: [], linked: [], players: {} }, present: new Set<string>() }; found.set(n, f); who.forEach(w => f.present.add(w));
    const item = r[4]!.trim(); if (!item || !(number * xp)) return;   // "no XP" and empty rows only record who was there
    const goal = item.startsWith('Goal - '); f.s.awards.push({ name: goal ? item.slice(7) : item, goal, number, xp, who });
  });
  return [...found.values()].map(({ s, present }) => { s.characters = names.filter(n => present.has(n)); for (const a of s.awards) if (a.who!.join('\n') === s.characters.join('\n')) delete a.who; return s; });
}
/** The sessions that aren't in the vault yet, and all that follows from them. */
export function imported(text: string, index: Index): { changes: Change[]; added: number; skipped: number } {
  const all = sessions(text), p = played(index), known = (s: Session) => `${s.date} ${s.title.trim().toLowerCase()}`, have = new Set(p.sessions.map(n => known(n.session))), next = new Map<string, number>(), numberOf = (c: string) => { const n = next.get(c) ?? nextNumber(p, c); next.set(c, n + 1); return n; };
  const fresh = all.filter(s => !have.has(known(s))).sort(byDate).map(s => ({ ...s, number: numberOf(s.campaign), characters: s.characters.map(c => NAMES[c] ?? c), awards: s.awards.map(a => a.who ? { ...a, who: a.who.map(c => NAMES[c] ?? c) } : a) }));
  const taken = fresh.find(s => index.names.has(sessionFile(s).toLowerCase())); if (taken) throw new Problem(`“${sessionFile(taken)}” is there already. Nothing was imported.`);
  return { changes: fresh.length ? afterwards(index, fresh.map(s => ({ path: `${sessionHome(index, s.campaign)}${sessionFile(s)}.md`, after: write(s) }))) : [], added: fresh.length, skipped: all.length - fresh.length };
}
