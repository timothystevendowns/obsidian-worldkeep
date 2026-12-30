import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calendar, WorldDate, dated, hasOld, numberOf, oldCalendars, plainCalendars, readCalendars, trying, writeCalendars, wrongCalendars } from '../src/world/calendar';
import { Index } from '../src/world/index';

const old = oldCalendars();
test('the first two calendars meet where they always did', () => trying(old, () => {
  assert.equal(numberOf('0001st Cycle - Spring Season - 01st Day'), 0); assert.equal(numberOf('1-04-03'), 6011 * 360 + 2); assert.equal(numberOf('1354-02-31'), undefined);
  assert.equal(WorldDate.of(6011 * 360 + 1).title, 'Spring, day 2, cycle 6012'); assert.equal(WorldDate.of(6011 * 360 + 2).title, '3 Aipplemind 1');
  assert.equal(WorldDate.of(1).name, '1st Cycle - Spring Season - 02nd Day'); assert.equal(new WorldDate(1, 1354, 0, 28).name, '1354-01-28');
  assert.match(new WorldDate(0, 6012, 0, 9).problem!, /ends on Spring, day 3, cycle 6012/); assert.match(new WorldDate(1, 1, 0, 1).problem!, /starts on 3 Aipplemind 1/); assert.equal(new WorldDate(0, 6012, 0, 3).problem, undefined);
}));
test('every day has one date, and every date its day', () => {
  for (const list of [old, plainCalendars()]) trying(list, () => { for (let n = 0; n < 3_000_000; n += 97) { const d = WorldDate.of(n); assert.equal(d.number, n); assert.equal(numberOf(d.name), n); assert.equal(dated(d.cal, d.top.match(/day: (.*)/)![1]!), n); } });
});
test('months of any length', () => trying(plainCalendars(), () => {
  assert.equal(WorldDate.of(31).title, '1 February 1'); assert.equal(WorldDate.of(364).title, '31 December 1'); assert.equal(WorldDate.of(365).title, '1 January 2'); assert.equal(numberOf('1-02-29'), undefined);
}));
test('the file reads back as it was written', () => { for (const l of [old, plainCalendars()]) assert.deepEqual(readCalendars(writeCalendars(l), () => false), l); });
test('a vault without the file', () => {
  assert.equal(hasOld(['---\ntype: day\ncalendar: Pre-Serahic\nday: 1-01-01\n---\n']), true); assert.equal(hasOld(['The Serahic calendar: Serahic', '---\ntype: day\n---\ncalendar: Serahic\n']), false);
  assert.equal(readCalendars(undefined, () => true).length, 2); assert.equal(readCalendars(undefined, () => false).length, 1);
});
test('what can’t be a calendar', () => {
  const but = (f: (l: Calendar[]) => void) => { const l = oldCalendars(); f(l); return wrongCalendars(l); }; assert.equal(but(() => {}), undefined);
  assert.match(but(l => { l[0]!.name = 'serahic'; })!, /two calendars/); assert.match(but(l => { l[1]!.months[2]!.days = 0; })!, /1 to 1,000/); assert.match(but(l => { l[1]!.starts!.on = [6012, 5, 1]; })!, /no such day/); assert.match(but(l => { l[1]!.starts!.on = [1, 1, 1]; })!, /begin after/);
  assert.throws(() => readCalendars('{', () => false), /can’t be read/);
});
test('a day without a calendar is in the last one', () => trying(old, () => { const i = new Index(new Map([['A', '---\ntype: day\nday: 1354-01-28\n---\n'], ['B', '---\ntype: day\ncalendar: Moon\nday: 1-01-01\n---\n']]), []); assert.deepEqual([...i.days.keys()], ['A']); assert.equal(i.days.get('A')!.cal, 1); }));
