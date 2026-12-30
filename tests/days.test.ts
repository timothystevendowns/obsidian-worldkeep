import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oldCalendars, trying } from '../src/world/calendar';
import { edited, settled, stranded } from '../src/world/days';
import { Index } from '../src/world/index';
const note = (c: string, d: string) => `---\ntype: day\ncalendar: ${c}\nday: ${d}\n---\nWords.`, index = () => new Index(new Map([['Days/A', note('Pre-Serahic', '5000-02-60')], ['Days/B', note('Serahic', '1354-12-30')], ['Days/C', '---\ntype: day\nday: 1354-01-02\n---\n'], ['Events/E', '---\ntype: event\nstart: "[[5000th Cycle - Winter Season - 02nd Day]]"\n---\n']]), []);
const all = (f: () => void) => trying(oldCalendars(), f);
test('a new name is written in the notes of its days', () => all(() => { const l = edited(); l[1]!.name = 'Of Darth'; const c = settled(l, index(), undefined); assert.deepEqual(c.map(x => x.path), ['Worldkeep/Calendars.json', 'Days/B.md']); assert.equal(c[1]!.after, note('Of Darth', '1354-12-30')); }));
test('a day without a calendar keeps its own when another comes last', () => all(() => { const l = edited(); l.push({ name: 'Later', year: 'Year', date: 'day month', note: '{year}-{mm}-{dd} Later', months: [{ name: 'One', days: 10 }], starts: { on: [1400, 1, 1], as: [1, 1, 1] } }); const c = settled(l, index(), undefined); assert.equal(c.length, 2); assert.match(c[1]!.after!, /^calendar: Serahic$/m); }));
test('no day with a note is lost', () => all(() => {
  const but = (f: (l: ReturnType<typeof edited>) => void) => { const l = edited(); f(l); return stranded(l, index()); };
  assert.match(but(l => { l[1]!.months[11]!.days = 29; })!, /shorter month/); assert.match(but(l => { l[1]!.months.splice(3, 1); })!, /another month/); assert.match(but(l => { l.splice(0, 1); })!, /took out/); assert.equal(but(l => { l[1]!.months[11]!.days = 31; l[1]!.months.push({ name: 'More', days: 5 }); }), undefined);
}));
test('nor one that is only named', () => all(() => { const l = edited(); l[0]!.months[3]!.name = 'Frost'; assert.throws(() => settled(l, index(), undefined), /named by a month/); }));
