import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calendar, WorldDate, plainCalendars, use } from '../src/world/calendar';
import { Part, blankRow, lineOf, moved, planOf, rewritten, saved, saying, saysOf, wrongRow } from '../src/world/daynote';
import { Index } from '../src/world/index';

use(plainCalendars() as Calendar[]);
const t = (k: string) => `---\ntype: ${k}\n---\n`, TOP = '---\ntype: day\nday: 1110-03-02\n---\n';
const DAY = TOP + 'A [[Ann]] tale.\n\n\nMore.\n\n## Events\n- They land | [[Oak]] %%colour 12ab34%%\n* Odd one\n\n## Span:\n- [[Ann]] born in [[Oak]].\n- [[Elm]] begins\nnonsense\n\n## Notes\nKept.\n## Movement\n- [[Ann]] leaves [[Oak]] | horse\n- [[Cup]] is with [[Ann]]\n- [[Bob]] arrives [[Elm]] with [[Ann]]\n';
const vault = (day = DAY) => new Index(new Map([['C/Ann', t('character')], ['C/Bob', t('character')], ['I/Cup', t('item')], ['P/Oak', t('town')], ['P/Elm', t('town')], ['D/One', day]]), []);
const read = (i = vault()) => { const n = i.days.get('D/One')!.n; return { i, n, plan: () => planOf('D/One', n, i) }; };
test('a day is read in its parts, and put back word for word', () => {
  const { i, n, plan } = read(), p = plan(); assert.equal(p.story, 'A [[Ann]] tale.\n\n\nMore.\n\n## Notes\nKept.'); assert.deepEqual(p.rows.span.map(r => [r.who, r.does, r.place, !!r.raw]), [['Ann', 'born', 'Oak', false], ['Elm', 'begins', '', false], ['', 'born', '', true]]);
  assert.deepEqual(p.rows.movement.map(r => saying(r)), ['Ann leaves Oak by horse', 'Cup is with Ann', 'Bob arrives at Elm with Ann']); assert.deepEqual([p.rows.events[0]!.place, p.rows.events[0]!.colour], ['Oak', '#12ab34']); assert.equal(rewritten(DAY, p, plan(), n, i), DAY);
  for (const l of Object.values(p.rows).flat()) assert.equal(wrongRow(l, n, i), undefined);
});
test('only the line that changes is written', () => {
  const { i, n, plan } = read(), was = plan(), go = (f: (p: ReturnType<typeof plan>) => void) => { const p = plan(); f(p); return rewritten(DAY, was, p, n, i); };
  assert.equal(go(p => { p.rows.movement[0]!.way = 'boat'; }), DAY.replace('| horse', '| boat')); assert.equal(go(p => { p.rows.span[0]!.place = 'Elm'; }), DAY.replace('[[Ann]] born in [[Oak]].', '[[Ann]] is born in [[Elm]]')); assert.equal(go(p => { p.rows.events[0]!.text = 'They flee'; }), DAY.replace('They land', 'They flee'));
  assert.equal(go(p => { p.rows.span = []; }), DAY.replace(/## Span:[^]*nonsense\n\n/, '')); assert.equal(go(p => { p.rows.movement = []; }), DAY.replace(/\n## Movement[^]*$/, '\n')); assert.equal(go(p => { p.rows.movement.reverse(); }).split('\n').slice(-4, -1).join(), '- [[Bob]] arrives [[Elm]] with [[Ann]],- [[Cup]] is with [[Ann]],- [[Ann]] leaves [[Oak]] | horse');
  const s = go(p => { p.story = 'New.'; }); assert.ok(s.startsWith(TOP + 'New.\n\n## Events\n- They land | [[Oak]] %%colour 12ab34%%\n* Odd one\n\n## Span\n- [[Ann]] born in [[Oak]].')); assert.ok(s.includes('nonsense'));
});
test('a new line gets its heading, in its place', () => {
  const only = TOP + '## Movement\n- [[Ann]] leaves [[Oak]] | foot\n', { i, n, plan } = read(vault(only)), p = plan(); p.rows.span.push({ ...blankRow('span'), who: 'Bob', does: 'dies', place: 'Oak' });
  assert.equal(rewritten(only, plan(), p, n, i), TOP + '## Span\n- [[Bob]] dies in [[Oak]]\n\n## Movement\n- [[Ann]] leaves [[Oak]] | foot\n');
  const d = WorldDate.of(n + 1), e = planOf(undefined, d.number, i), f = planOf(undefined, d.number, i); f.rows.events.push({ ...blankRow('events'), text: 'It rains' }); const c = saved(d, e, f, i, 'Wet'); assert.equal(c.path, 'D/Wet.md'); assert.equal(c.before, undefined); assert.equal(c.after, d.top + '## Events\n- It rains\n'); assert.equal(saved(d, e, planOf(undefined, d.number, i), i).after, d.top);
});
test('each sort of thing has its own words, and what can’t be read is told', () => {
  const { i, n } = read(), row = (part: Part, x: object) => ({ ...blankRow(part), ...x }); assert.deepEqual([saysOf('Elm', i)[0], saysOf('Cup', i)[0], saysOf('Ann', i)[0]], ['begins', 'made', 'born']);
  for (const [r, l] of [[row('span', { who: 'Cup', does: 'made', place: 'Oak' }), '- [[Cup]] is made in [[Oak]]'], [row('span', { who: 'Cup', does: 'destroyed' }), '- [[Cup]] is destroyed'], [row('span', { who: 'Elm', does: 'moves', place: 'Oak' }), '- [[Elm]] moves to [[Oak]]'], [row('movement', { who: 'Ann', does: 'arrives', place: 'Elm', way: 'teleport' }), '- [[Ann]] arrives [[Elm]] | teleport']] as const) { assert.equal(lineOf(r, n, i), l); assert.equal(wrongRow(r, n, i), undefined, l); }
  assert.match(wrongRow(row('movement', { who: 'Ann' }), n, i)!, /where Ann leaves/); assert.match(wrongRow(row('span', { who: 'Zed' }), n, i)!, /no note called Zed/); assert.match(wrongRow(row('movement', { who: 'Ann', does: 'with', by: 'Ann' }), n, i)!, /themselves/); assert.match(wrongRow(row('events', { text: 'Rain', place: 'Ann' }), n, i)!, /isn’t a place/);
});
test('a line moves to another day, whether it has a note or not', () => {
  const { i, n, plan } = read(), r = plan().rows.movement[0]!, [a, b] = moved('D/One', r, WorldDate.of(n + 2), i); assert.equal(a!.after, DAY.replace('- [[Ann]] leaves [[Oak]] | horse\n', '')); assert.equal(b!.before, undefined); assert.equal(b!.after, WorldDate.of(n + 2).top + '## Movement\n- [[Ann]] leaves [[Oak]] | horse\n');
});
