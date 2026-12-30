import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Calendar, plainCalendars, use } from '../src/world/calendar'; import { Index } from '../src/world/index'; import { load } from '../src/world/timeline'; import { step } from '../src/world/movement';
use(plainCalendars() as Calendar[]);
const day = (d: string) => `---\ntype: day\nday: ${d}\n---\n`, thing = "---\ntype: item\n---\n", one = "---\ntype: character\n---\n";
const world = (days: Record<string, string>) => new Index(new Map([['Items/Crown', thing], ['Items/Gem', thing], ['Characters/Ann', one], ['Characters/Bob', one], ...['Darth', 'Tully', 'Viskwind'].map((p): [string, string] => ['Locations/' + p, '---\ntype: city\n---\n']), ...Object.entries(days).map(([d, l]): [string, string] => ['Time Line/' + d, day(d) + '## Movement\n' + l + '\n'])]), []);
const way = (i: Index, who = 'Items/Crown') => { const t = load(i); return t.moves.filter(m => m.whom === who).map(m => `${t.page.days.findIndex(d => d.s === m.day)} ${m.leaves ? 'from' : 'to'} ${m.place.slice(10)} ${m.way}`); };
const TRIP = { '1110-01-01': '- [[Ann]] arrives [[Darth]] | foot', '1110-01-05': '- [[Ann]] leaves [[Darth]] | horse', '1110-01-09': '- [[Ann]] arrives [[Tully]] | horse', '1110-02-01': '- [[Ann]] leaves [[Tully]] | boat', '1110-02-09': '- [[Ann]] arrives [[Viskwind]] | boat' };
test('a thing goes with someone until its own next line', () => {
  assert.deepEqual(way(world({ ...TRIP, '1110-01-03': '- [[Crown]] is with [[Ann]]' })), ['1 to Darth foot', '2 from Darth horse', '3 to Tully horse', '4 from Tully boat', '5 to Viskwind boat']);
  const left = world({ ...TRIP, '1110-01-03': '- [[Crown]] is with [[Ann]]', '1110-01-20': '- [[Crown]] arrives [[Tully]] | foot' }); assert.deepEqual(way(left).slice(-2), ['3 to Tully horse', '4 to Tully foot']); assert.equal(load(left).held.size, 0);
  // Set down on the day they arrive, it arrives once.
  assert.deepEqual(way(world({ ...TRIP, '1110-01-03': '- [[Crown]] is with [[Ann]]', '1110-01-09': TRIP['1110-01-09'] + '\n- [[Crown]] arrives [[Tully]] | horse' })), ['1 to Darth foot', '2 from Darth horse', '3 to Tully horse']);
});
test('it can say where it leaves with them, and goes at their pace', () => {
  for (const l of ['- [[Crown]] leaves [[Darth]] with [[Ann]]', '- [[Crown]] leaves [[Darth]] | with [[Ann]]', '- [[Crown]] leaves [[Darth]] | foot with [[Ann]]', '- [[Crown]] leaves [[Darth]] with [[Ann]] | horse.']) {
    const i = world({ ...TRIP, '1110-01-01': TRIP['1110-01-01'] + '\n- [[Crown]] arrives [[Darth]] | foot', '1110-01-05': l + '\n' + TRIP['1110-01-05'] }); assert.deepEqual(way(i), ['0 to Darth foot', '1 from Darth horse', '2 to Tully horse', '3 from Tully boat', '4 to Viskwind boat'], l); assert.equal(load(i).held.get('Items/Crown'), 'Characters/Ann');
  }
});
test('it passes from one to another, and takes along what is in it', () => {
  const i = world({ ...TRIP, '1110-01-03': '- [[Crown]] is with [[Ann]]\n- [[Gem]] is with [[Crown]]', '1110-01-09': TRIP['1110-01-09'] + '\n- [[Bob]] arrives [[Tully]] | foot\n- [[Crown]] is with [[Bob]]', '1110-01-12': '- [[Bob]] leaves [[Tully]] | foot', '1110-01-15': '- [[Bob]] arrives [[Darth]] | foot' });
  assert.deepEqual(way(i), ['1 to Darth foot', '2 from Darth horse', '3 to Tully horse', '4 from Tully foot', '5 to Darth foot']); assert.deepEqual(way(i, 'Items/Gem'), way(i));
});
test('nothing goes round in circles, and other lines read as they did', () => {
  const i = world({ ...TRIP, '1110-01-03': '- [[Crown]] is with [[Gem]]\n- [[Gem]] is with [[Crown]]' }); assert.deepEqual(way(i), []); const s = (l: string) => step(l, 1, i);
  assert.equal(s('- [[Ann]] leaves [[Darth]]'), undefined); assert.equal(s('- [[Crown]] is with [[Darth]]'), undefined); assert.equal(s('- [[Crown]] is with [[Crown]]'), undefined); assert.equal(s('- [[Crown]] leaves [[Darth]] with [[Nobody]]'), undefined); assert.deepEqual(s('- [[Ann]] arrives at [[Darth]] | foot'), { day: 1, who: 'Ann', whom: 'Characters/Ann', leaves: false, at: 'Darth', place: 'Locations/Darth', way: 'foot' });
  assert.match(load(world({ '1110-01-03': '- [[Crown]] is with [[Ann]]' })).page.days[0]!.html, /Crown.* is with .*Ann/);
});
test('where its bearer dies is where it is, once', () => {
  const life = (d: string, l: string) => ['Time Line/' + d, day(d) + '## Span\n' + l + '\n'] as [string, string], i = (days: Record<string, string>) => { const w = world(days); return new Index(new Map([...w.all.map((p): [string, string] => [p, w.text(p)]), life('1110-03-01', '- [[Ann]] dies at [[Viskwind]]')]), []); };
  assert.deepEqual(way(i({ '1110-01-03': '- [[Crown]] is with [[Ann]]' })), ['1 to Viskwind foot']); assert.equal(way(i({ ...TRIP, '1110-01-03': '- [[Crown]] is with [[Ann]]' })).length, 5);
});
test('passed on partway through a day, it goes along from there', () => {
  const i = world({ ...TRIP, '1110-01-05': '- [[Crown]] is with [[Ann]]\n' + TRIP['1110-01-05'] }); assert.deepEqual(way(i).slice(0, 2), ['1 from Darth horse', '2 to Tully horse']);
  const j = world({ '1110-01-01': '- [[Ann]] arrives [[Darth]] | foot\n- [[Crown]] is with [[Ann]]\n- [[Ann]] leaves [[Darth]] | horse', '1110-01-09': '- [[Ann]] arrives [[Tully]] | horse' }); assert.deepEqual(way(j), ['0 to Darth foot', '0 from Darth horse', '1 to Tully horse']);
});
