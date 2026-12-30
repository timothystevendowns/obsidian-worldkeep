import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Index } from '../src/world/index';
import { asked, kept, mapNamed, renamed, shows, table } from '../src/world/tags';

const F = '```', vault = (extra: Record<string, string> = {}) => new Index(new Map(Object.entries({
  'Places/Nimria': '---\ntype: world\nmap: "[[World.png]]"\n---\n', 'Places/Realm/Realm': '---\ntype: region\nmap: "[[Realm.png]]"\n---\n',
  'Places/Realm/Darth': `---\ntype: city\nmap: "[[Darth.png]]"\n---\n${F}wb-map\nMaps/Darth.png\n${F}\n`, 'Places/Realm/Lair': '---\ntype: city\nmap: "[[Lair.png]]"\npublish: false\n---\n', 'Notes/Trip': 'No map', ...extra,
})), ['Maps/World.png', 'Maps/Realm.png', 'Maps/Darth.png', 'Maps/Lair.png']);

test('a block names a map in any way that a note can be named', () => {
  for (const t of ['Darth', '\n  darth \n', '[[Darth]]', '[[Places/Realm/Darth|the city]]', 'Places/Realm/Darth.md']) assert.deepEqual(mapNamed(asked(t), vault()), { on: 'Places/Realm/Darth' }, t);
  for (const t of ['', '\n', 'Nimria', '[[Places/Nimria]]']) assert.deepEqual(mapNamed(asked(t), vault()), {}, t);
  assert.equal(mapNamed('Trip', vault()), undefined);
});
test('a place shows its own map unless that is on the page already', () => {
  const v = vault(); assert.deepEqual(['Places/Nimria', 'Places/Realm/Realm', 'Places/Realm/Darth', 'Notes/Trip'].map(p => shows(p, v)), [true, true, false, false]);
  const with1 = (t: string) => shows('Places/Realm/Realm', vault({ 'Places/Realm/Realm': `---\ntype: region\nmap: "[[Realm.png]]"\n---\n${F}world-map\n${t}\n${F}\n` })); assert.equal(with1('Realm'), false); assert.equal(with1('Darth'), true);
});
test('the website knows every map, and a hidden one only when a page asks for it', () => {
  const v = vault(), t = table(v, kept(v), 'Places/World Page', 'Time'); assert.ok(!('lair' in t.maps)); assert.match(t.maps['darth']!, /Website - Darth\.svg$/); assert.equal(t.maps[''], 'Places/World Page.md'); assert.equal(t.line, 'Time.md');
  assert.deepEqual(Object.keys(t.pages).sort(), ['Places/Nimria.md', 'Places/Realm/Realm.md']);
  assert.ok(kept(vault({ 'Notes/Trip': `${F}world-map\nLair\n${F}` })).has('Places/Realm/Lair')); assert.ok(kept(vault({ 'Admin/Guide': `${F}world-map\nLair\n${F}` })).has('Places/Realm/Lair'));
});
test('a block keeps to its place when that gets a new name', () => {
  const go = (l: string) => renamed(`a Darth\n${F}world-map\n${l}\n${F}\n`, 'Places/Darth', 'Places/New Darth').split('\n')[2];
  assert.deepEqual(['Darth', '[[Darth]]', 'Places/Darth', 'Realm'].map(go), ['New Darth', '[[New Darth]]', 'Places/New Darth', 'Realm']);
});
