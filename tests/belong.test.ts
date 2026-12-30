import { test } from 'node:test'; import assert from 'node:assert/strict';
import { factionsOf, joined, membersOf, ownFactions, withFactions } from '../src/world/belong'; import { Calendar, plainCalendars, use } from '../src/world/calendar'; import { Index } from '../src/world/index'; import { rewritten, thing } from '../src/world/things';
use(plainCalendars() as Calendar[]);
const world = () => new Index(new Map<string, string>([['Factions/Guild/Guild', '---\ntype: faction\nplaces:\n  - "[[Tully]]"\nstart: "[[1100-02-03]]"\n---\n'], ['Factions/Guild/Thieves', '---\ntype: faction\n---\n'], ['Characters/Ann', '---\ntype: character\n---\n## Factions\n- [[Thieves]]\n'],
  ['Items/Crown', '---\ntype: item\nfactions:\n  - "[[Guild]]"\n---\nGold.\n'], ['Locations/Darth', '---\nfactions:\n  - "[[Thieves]]"\n---\nA city.\n'], ['Locations/Tully', 'A town.\n'], ['Time Line/1110-01-01', '---\ntype: day\nday: 1110-01-01\n---\n[[Thieves]] rob the bank.\n']]), []);
test('characters, places, things and days belong to factions, and to what those are part of', () => {
  const i = world(), of = (p: string) => [...factionsOf(i).get(p) ?? []].sort().join(); for (const p of ['Characters/Ann', 'Locations/Darth', 'Time Line/1110-01-01']) assert.equal(of(p), 'Guild,Thieves', p);
  assert.equal(of('Items/Crown'), 'Guild'); assert.equal(of('Locations/Tully'), 'Guild'); assert.deepEqual(membersOf(i).get('Thieves')!.sort(), ['Characters/Ann', 'Locations/Darth', 'Time Line/1110-01-01']);
});
test('a note takes up factions and lets them go, and nothing else in it changes', () => {
  const t = 'A town.\n', a = withFactions(t, ['Guild', 'Thieves']); assert.deepEqual(ownFactions(a), ['Guild', 'Thieves']); assert.ok(a.endsWith('A town.\n')); assert.equal(withFactions(a, []), t);
});
test('a faction has a first and a last day', () => {
  const i = world(), t = thing('Factions/Guild/Guild', i); assert.ok(t.start != null); assert.equal(t.end, undefined); const s = i.text('Factions/Guild/Guild');
  const b = rewritten('factions', s, t, { ...t, end: t.start! + 1 }, i); assert.match(b, /\nend: "\[\[1100-02-04\]\]"\n/); assert.equal(rewritten('factions', b, { ...t, end: t.start! + 1 }, t, i), s);
});
test('someone, a place or a thing joins a faction from its page, and leaves it again', () => {
  const i = world(); for (const p of ['Characters/Ann', 'Items/Crown', 'Locations/Tully', 'Locations/Darth']) for (const f of ['Factions/Guild/Guild', 'Factions/Guild/Thieves']) {
    const t = i.text(p), a = joined(p, f, true, i); if (a === t) { assert.notEqual(joined(p, f, false, i), t, `${p} is in ${f}`); continue; }
    const next = new Index(new Map([[p, a], ['Factions/Guild/Guild', i.text('Factions/Guild/Guild')], ['Factions/Guild/Thieves', i.text('Factions/Guild/Thieves')]]), []); assert.ok(factionsOf(next).get(p)!.has(f.split('/').pop()!)); assert.equal(joined(p, f, false, next), t);
  }
});
