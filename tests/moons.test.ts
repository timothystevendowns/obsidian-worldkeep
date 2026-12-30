import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centres, goesRound, innerOf, mapsFor } from '../src/world/atlas';
import { Index } from '../src/world/index';
import { placeTypes, readTypes, typeNamed, useTypes, wrongTypes } from '../src/world/kinds';
import { drawnAs, monthOf, moonsOf, usual } from '../src/world/moons';
import { facts, redated } from '../src/world/place';
import { places, sorts } from '../src/world/pins';

const KM = 40_000, note = (type: string, more = '') => `---\ntype: ${type}\n${more}---\n`;
const vault = (more: Record<string, string> = {}) => new Index(new Map(Object.entries({
  'P/World': note('world'), 'P/Big': note('moon', 'size: 3000\ndistance: 381972\nmap: "[[Big.png]]"\n'), 'P/Far': note('moon', 'distance: 900000\n'), 'P/Big/Dome': note('city'), 'P/Far/Dust': note('town'), 'P/Town': note('town'), ...more,
})), ['Maps/Big.png']);
test('moons are places that go round the world, the nearest first', () => {
  const [a, b] = moonsOf(vault(), KM); assert.deepEqual([a!.name, a!.size, a!.days, a!.map], ['Big', 3000, 30, 'Maps/Big.png']); assert.equal(b!.name, 'Far'); assert.ok(b!.days > 100); assert.equal(b!.size, usual(KM).size);
  assert.equal(monthOf(usual(KM).far, KM), 30); assert.ok(drawnAs(b!, KM).far > drawnAs(a!, KM).far); assert.ok(drawnAs({ ...a!, far: 7000 }, KM).far > 1.1);
});
test('moons with the same month are spread over it', () => { const l = moonsOf(vault({ 'P/Twin': note('moon', 'distance: 381972\n') }), KM); assert.deepEqual(l.map(m => [m.name, m.ahead]), [['Big', 0], ['Twin', 15], ['Far', 0]]); });
test('a moon is on no map, and what lies on it is only on its own', () => {
  const i = vault(); assert.deepEqual(mapsFor('P/Big', i), []); assert.deepEqual(mapsFor('P/Big/Dome', i), ['P/Big']); assert.deepEqual(mapsFor('P/Far/Dust', i), []); assert.deepEqual(mapsFor('P/Town', i), [undefined]);
  const m = innerOf('P/Big', i)!; assert.ok(m.globe); assert.equal(Math.round(m.km), 9425); const { free, pinned } = places(i, []); assert.ok(![...free, ...pinned].some(p => p.type === 'moon'));
});
test('the type is always there, whatever the settings say', () => {
  assert.ok(sorts().includes('moon')); assert.ok(!placeTypes().some(t => t.type === 'moon')); useTypes(readTypes('{"types":[{"type":"town","icon":"town"},{"type":"Moon","icon":"town"}]}')); assert.equal(typeNamed('moon')!.icon, 'moon'); assert.ok(!placeTypes().some(t => /moon/i.test(t.type))); useTypes(); assert.match(wrongTypes([{ type: 'Moon', icon: '' }])!, /already means/);
});
test('its size and distance are kept in its note, and go when it is something else', () => {
  const i = vault(), was = facts('P/Big', i); assert.deepEqual([was.size, was.far], [3000, 381972]); const own = (now: Partial<typeof was>, from = was) => redated({ ...from, ...now }, from, from.path, from.name, i).changes.find(c => c.path === from.path + '.md')!.after!;
  assert.match(own({ size: 1200.5 }), /size: 1200.5\ndistance: 381972/); const town = own({ kind: 'town' }); assert.doesNotMatch(town, /size:|distance:/); assert.match(town, /map width: 9424/); assert.match(town, /map shape: globe/);
  const t = facts('P/Town', i), moon = own({ kind: 'moon', size: 5, far: 9e4, map: 'Maps/Big.png' }, t); assert.match(moon, /type: moon/); assert.match(moon, /size: 5/); assert.doesNotMatch(moon, /map (width|shape)/);
});
test('worlds go round each other, never in a ring', () => {
  const i = vault({ 'P/World': note('world', 'main world: true\n'), 'P/Second': note('world', 'orbits: "[[World]]"\ndistance: 90000\nmap width: 9000\n'), 'P/Third': note('world'), 'P/Pip': note('moon', 'orbits: "[[Second]]"\n') });
  assert.equal(goesRound('P/Second', i), 'P/World'); assert.equal(goesRound('P/Pip', i), 'P/Second'); assert.equal(goesRound('P/Big', i), 'P/World'); assert.equal(goesRound('P/World', i), undefined); assert.equal(goesRound('P/Town', i), undefined);
  assert.deepEqual(centres('P/World', i), ['P/Third']); assert.deepEqual(centres('P/Second', i), ['P/World', 'P/Third']); assert.deepEqual(centres(undefined, i), ['P/World', 'P/Second', 'P/Third']);
  assert.deepEqual(moonsOf(i, KM).map(m => m.name).sort(), ['Big', 'Far', 'Second']); const s = moonsOf(i, KM).find(m => m.name === 'Second')!; assert.ok(s.world); assert.equal(Math.round(s.size), Math.round(9000 / Math.PI)); assert.deepEqual(moonsOf(i, 9000, 'P/Second').map(m => m.name), ['Pip']);
  const third = innerOf('P/Third', i)!; assert.equal(third.map, ''); assert.ok(third.globe && third.world); assert.equal(facts('P/Third', i).map, undefined);
});
test('a moon that already goes round the main world isn’t written over', () => { const i = vault(), was = facts('P/Far', i), c = redated({ ...was, far: 800000 }, was, was.path, was.name, i).changes[0]!; assert.doesNotMatch(c.after!, /orbits/); });
