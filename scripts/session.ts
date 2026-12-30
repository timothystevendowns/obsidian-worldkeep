// Saves a made-up session in a copy of a vault, just as the Mac app's test sessionToCompare does in another copy. The two must then be the same.
// npx tsx scripts/session.ts <copy of a vault>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { refreshed, sessionFile, sessionHome, played, totals, withParty, Session } from '../src/world/sessions';
import { drawn, thereIn } from '../src/world/charts';
import { vaultAt } from './files';
const vault = process.argv[2]!; if (!vault || vault.includes('Mobile Documents')) throw new Error('Give a copy of a vault, never the real one.');
let index = vaultAt(vault); const p = played(index), bare: Session = { number: 99, date: '2026-12-27', campaign: 'Campaign 06 - The Waste', title: 'The "Trial": a|b', characters: [], awards: [], linked: [], players: {} };
const s = withParty(bare, p); s.awards = [{ name: 'Frost Giant', goal: false, number: 2, xp: 3900 }, { name: 'Trial Beast', goal: false, number: 3, xp: 450, who: s.characters.slice(0, 2) }, { name: 'Lizardfolk Priests', goal: false, number: 1, xp: 77 }, { name: 'Win: the day', goal: true, number: 1, xp: 1001 }];
const save = (c: { path: string; before?: string; after?: string }[]) => { for (const x of c) { const f = `${vault}/${x.path}`; if ((existsSync(f) ? readFileSync(f, 'utf8') : undefined) !== x.before) throw new Error('not as expected: ' + x.path); writeFileSync(f, x.after!); } console.log(c.length, 'files changed'); };
save(refreshed(index, { path: sessionHome(index, s.campaign) + sessionFile(s), session: s })); index = vaultAt(vault); save(refreshed(index));
const d = drawn(index, totals(played(index)), thereIn(index), true)!; writeFileSync(`${vault}/${d.path}.md`, d.text); console.log(d.count, 'charts;', s.characters.join(', '));
