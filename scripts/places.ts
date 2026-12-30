// Reads, changes and adds shops, taverns, farms and temples in a copy of a vault, just as the Mac app's test placesToCompare does in another copy. The two must then be the same.
// npx tsx scripts/places.ts <copy of a vault> <file for what was read>
import { renameSync, writeFileSync } from 'node:fs';
import { SHOPS } from '../src/world/tables';
import * as T from '../src/world/trade';
import { area, districts, isAt, listPage, listed, religions, scan, sizeOf } from '../src/world/towns';
import { vaultAt } from './files';
const [vault, out] = process.argv.slice(2) as [string, string]; if (!vault || vault.includes('Mobile Documents')) throw new Error('Give a copy of a vault, never the real one.');
let index = vaultAt(vault); const { towns, shops } = scan(index), put = (p: string, t: string) => { writeFileSync(`${vault}/${p}.md`, t); index = vaultAt(vault); }, list = () => { const l = listPage(index); if (l) put(l.change.path.slice(0, -3), l.change.after!); };
const fits = SHOPS.flatMap(s => T.TOWNS.flatMap(town => T.TECH.map(tech => { const f = T.fitting({ ...T.blank('shop', town), style: s.label, tech }); return `${f.goods.length} ${f.magic.length}`; })));
const prices = [0, 0.004, 0.02, 0.055, 0.13, 0.97, 1.24, 1.26, 7.3, 19.9, 20.5, 99.6, 101, 1049, 4317, 43170, 999999];
const o = { towns: towns.map(t => `${t.path}|${t.kind}|${sizeOf(t) ?? ''}|${districts(t, towns).map(d => d.name).join()}`), shops: shops.map(s => `${s.path}|${s.trade}|${s.what ?? ''}|${s.at ?? ''}`), here: towns.map(t => shops.filter(s => isAt(s, t)).map(s => `${s.name}|${area(s, t)}`)).filter(l => l.length), religions: religions(index).map(r => `${r.group}|${r.name}|${T.godOf(r.name)}`), fits, prices: prices.map(p => `${T.money(p)}|${T.money(T.roundPrice(p))}|${T.money(T.niceRound(p))}`), parsed: ['1,050 gp', '3 gp 5 sp 2 cp', '2 pp', '1.5 gp', 'free'].map(T.priceOf), sections: Object.fromEntries(shops.map(s => [s.name, Object.fromEntries(T.sections(T.read(s.name, index.text(s.path), s.trade)))])) };
writeFileSync(out, JSON.stringify(o, null, 1));
const r = (name: string, sort: string, price: number, note: string, number = 1): T.Row => ({ name, sort, price, note, number }), about = 'a trial | with "quotes"', today = new Date().toLocaleDateString('sv');
const fill = (m: T.Made) => { m.blurb = 'A trial *flavour*.'; m.lead = 'Una "Red" Vane'; m.about = about; if (m.trade !== 'shop') { m.people = [{ name: 'Odo Flint', role: 'Cook', about: 'a cook' }, { name: 'Pell Lowe', role: '', about: 'a friend' }]; m.troubles = ['First trouble.', 'Second.']; }
  if (m.trade === 'shop') { m.style = 'Curio Dealer'; m.tech = 'Renaissance'; m.magical = 'Abundant'; m.prices = 'Pricey'; m.markup = 1.234; m.stock = [r('Acid', 'Weapon', 1050, 'A | b', 3), r('Rope', '', 0.13, '')]; m.magic = [r('Trial Ring', 'Very Rare', 43000, 'Line one\nline two')]; }
  else if (m.trade === 'tavern') { m.style = 'Inn'; m.quality = 'Aristocratic'; m.stock = [r('Honeyed quail', 'Food', 2.5, ''), r('Ale (mug)', 'Drink', 0.24, 'House speciality.')]; m.rooms = [r('Shared room', '', 0.1, '', 3)]; m.tonight = 'A song. '; m.patrons = [{ name: 'Ulf Tallow', role: '', about: 'a guard' }]; }
  else { m.stock = [r('Trial thing', '', 325, 'Includes a gem'), r('Another', '', 0.01, '')]; m.features = ['One thing', ' Another ']; if (m.trade === 'farm') { m.style = 'Orchard'; m.size = 'Estate'; } else { m.style = 'Great Temple'; m.size = m.style; m.religion = religions(index)[1]!.name; } } return m; };
for (const s of shops) { const t = index.text(s.path), m = T.read(s.name, t, s.trade), town = 'Darth'; put(s.path, T.written(m, town, today, t)); fill(m); m.town = 'City'; put(s.path, T.written(m, town, today, index.text(s.path))); }
{ const s = shops[0]!, to = s.path.slice(0, s.path.lastIndexOf('/') + 1) + 'Trial Renamed'; renameSync(`${vault}/${s.path}.md`, `${vault}/${to}.md`); index = vaultAt(vault); }
list();
const names = [towns.find(t => t.name === 'Darth')!, towns.find(t => t.kind === 'village')!];
for (const t of names) for (const trade of T.TRADES) { const name = `Trial ${trade} of ${t.name}`, p = `${t.folder}/${name}`, m = fill(T.blank(trade, 'Town')); m.name = name; put(p, T.written(m, t.name, today)); put(t.path, listed(name, trade, index.text(t.path))); list(); }
console.log(shops.length, 'places;', towns.length, 'towns;', names.map(t => t.path).join(', '));
