// Reads and changes the beasts in a copy of a vault, just as the Mac app's test beastsToCompare does in another copy. The two must then be the same.
// npx tsx scripts/beasts.ts <copy of a vault> <file for what was read> <file for the words to read>
import { readFileSync, writeFileSync } from 'node:fs';
import * as B from '../src/world/beasts';
import { imported } from '../src/world/import';
import { Lore, newRecord, records } from '../src/world/records';
import { fromWords } from '../src/world/reader';
import { afterwards } from '../src/world/sessions';
import type { Change } from '../src/world/edits';
import { vaultAt } from './files';
const [vault, out, wordsFile] = process.argv.slice(2) as [string, string, string]; if (!vault || vault.includes('Mobile Documents')) throw new Error('Give a copy of a vault, never the real one.');
let index = vaultAt(vault); const all = records(index), beasts = all.filter(r => r.kind === 'monster'), tokens = B.tokenFiles(index.files), blocks = beasts.flatMap(r => B.blocks(index.text(r.path)));
const signed = (n: number) => n < 0 ? `-${-n}` : `+${n}`;
// Each block as words in the new layout, in the old one, and in capitals.
const words = blocks.map(h => B.read(h)).filter(b => !!b).flatMap(b => {
  const rest = (sep: string) => b.sections.flatMap(s => [s.name, ...s.entries.map(e => (e.name ? e.name + (/[!?.]$/.test(e.name) ? ' ' : '. ') : '') + e.text)]).join(sep), stat = (l: string) => b.fields.find(f => f.label === l)?.value ?? '';
  const modern = [b.name, b.meta, `AC ${stat('AC')}\tInitiative ${stat('Initiative')}`, ...b.fields.slice(2, 4).map(f => `${f.label} ${f.value}`), '\tMod\tSave', ...b.abilities.map((a, i) => `${B.ABILITIES[i]}\t${a[0]}\t${signed(a[1]!)}\t${signed(a[2]!)}`), ...b.fields.slice(4).map(f => `${f.label} ${f.value}`), rest('\n')].join('\n');
  const old = [b.name.toUpperCase(), b.meta, 'Armor Class', stat('AC'), 'Hit Points', stat('HP'), `Speed ${stat('Speed')}`, B.ABILITIES.join(' '), b.abilities.map(a => `${a[0]} (${signed(a[1]!)})`).join(' '), `Challenge ${stat('CR')}`, 'Proficiency Bonus +3', rest('\n').replace(/(.{70}\S*) /g, '$1\n').toUpperCase().slice(0, 40) + rest('\n').slice(40).replace(/(.{70}\S*) /g, '$1\n')].join('\n'); return [modern, old];
});
writeFileSync(wordsFile, JSON.stringify(words));
const read = { count: beasts.length, blocks: blocks.map(h => { const b = B.read(h); return b ? B.html(b) : null; }), suggested: beasts.map(r => B.suggested(r.name, tokens)), tokens: beasts.map(r => B.tokensOf(index.text(r.path))), files: tokens, words: words.map(w => { const r = fromWords(w); return r ? [B.html(r.block), r.unsure.join()] : null; }), blank: B.html(B.blank('A <b> & "c"', 700)), free: [B.freeToken('Goblin 01', 'png', tokens), B.freeToken(' No: such/one ', 'png', tokens)] };
writeFileSync(out, JSON.stringify(read, null, 1)); console.log(beasts.length, 'beasts;', blocks.length, 'blocks,', blocks.filter(h => !B.read(h)).length, 'unreadable;', blocks.filter(h => { const b = B.read(h); return b && B.html(b) !== h.trim(); }).length, 'written differently;', words.length, 'texts,', read.words.filter(w => !w).length, 'not read');
const save = (c: Change[]) => { for (const x of c) writeFileSync(`${vault}/${x.path}`, x.after!); index = vaultAt(vault); }, change = (name: string, f: (t: string) => string, more = true) => { const r = records(index).find(r => r.name === name)!, c = { path: r.path + '.md', before: index.text(r.path), after: f(index.text(r.path)) }; save(more ? afterwards(index, [c]) : [c]); };
const b = B.blank('Trial Wyrm', 700); b.sections[0]!.entries = [{ name: 'Bite', text: 'Melee Attack Roll: +5, reach 5 ft. Hit: 8 damage, and the target has the Poisoned condition.\nIt is Prone.' }]; b.fields[2]!.value = '52 (7d10 + 14)';
{ const n = newRecord('monster', 'Trial Wyrm', 700, () => new Lore(index)); save(afterwards(index, [{ ...n, after: B.withTokens(B.withBlock(n.after!, b), tokens.slice(0, 2)) }])); }
save([newRecord('goal', 'Trial: goal', 250, () => new Lore(index))]);
change('Trial: goal'.replace(':', ''), t => B.withXP(t, 300, 'goal'));
const one = beasts.find(r => B.blocks(index.text(r.path)).length === 1 && B.read(B.blocks(index.text(r.path))[0]!) && index.text(r.path).includes('## See also'))!, two = B.read(B.blocks(index.text(one.path))[0]!)!; two.fields.find(f => f.label === 'CR')!.value = '4 (XP 1,100; PB +2)'; two.meta = 'Large Beast'; two.sections[0]!.entries.push({ name: 'Trial!', text: 'Hides < well & "truly".' });
change(one.name, t => B.withBlock(t, two, 0)); change(one.name, t => B.withTokens(t, tokens.slice(3, 6)), false); change(one.name, t => B.withTokens(t, tokens.slice(4, 5)), false);
const none = beasts.find(r => !B.blocks(index.text(r.path)).length); if (none) change(none.name, t => B.withBlock(t, B.blank(none.name, none.xp))); const many = beasts.find(r => r.name !== one.name && r.xp && all.length)!; change(many.name, t => B.withXP(t, 123, 'monster'));
const csv = 'Session,Date,Game,Session Title,Item,Number,XP,Total,XP Per PC,PC Count,Other,K,Sorin\n201,2026-12-28,Campaign 06 - The Waste,"One, two",Goblin,5,"1,050",250,83,3,N,Y,Y\n201,2026-12-28,Campaign 06 - The Waste,"One, two",Goal - Win,1,101,101,51,2,N,Y,N\n97,2026-12-28,Campaign 06 - The Waste,x,,0,0,0,0,1,N,Y,N\n,,,,,,,,,,60,134,83'; writeFileSync(`${out}.csv`, csv);
const i = imported(csv, index); save(i.changes); console.log(i.added, i.skipped, 'imported;', one.name, '/', none?.name, '/', many.name);
