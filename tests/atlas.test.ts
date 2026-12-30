import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderOf, innerOf, mapsFor, moving, parentOf, pathFor, root, tree } from '../src/world/atlas';
import { Index } from '../src/world/index';
import { DEFAULTS, readTypes, useTypes, writeTypes, wrongTypes, look, orderOf, pinned, styled } from '../src/world/kinds';
import { facts, redated } from '../src/world/place';
import { layerFor, layerOf } from '../src/world/layers';
import { Pin, follow, gone, placed, pinnedAt } from '../src/world/pins';

const note = (type: string, more = '') => `---\ntype: ${type}\n${more}---\n`;
const vault = () => new Index(new Map(Object.entries({
  'Places/West/West': note('region', 'map: "[[West.png]]"\nmap width: 900\n'), 'Places/West/Oak': note('city', 'map: "[[Oak.png]]"\n'), 'Places/West/Oak/Docks': note('district'), 'Places/West/Oak/Docks/The Eel': note('tavern'), 'Places/East/East': note('region'), 'Far/Well': note('place', 'location: "[[Docks]]"\n'), 'Places/Ruby': note('item'),
})), ['Maps/West.png', 'Maps/Oak.png']);
test('places nest by their folders, a folder beside a note, or what the note says', () => {
  const i = vault(), t = tree(i); assert.deepEqual(t.get(''), ['Places/East/East', 'Places/West/West']); assert.deepEqual(t.get('Places/West/West'), ['Places/West/Oak']); assert.deepEqual(t.get('Places/West/Oak/Docks'), ['Places/West/Oak/Docks/The Eel', 'Far/Well']);
  assert.equal(parentOf('Far/Well', i), 'Places/West/Oak/Docks'); assert.equal(root(i), 'Places/'); assert.equal(folderOf('Places/West/West'), 'Places/West'); assert.equal(pathFor('Inn', 'tavern', 'Places/West/Oak', i), 'Places/West/Oak/Inn'); assert.equal(pathFor('North', 'region', undefined, i), 'Places/North/North');
});
test('places can all be in the world’s own folder, and nothing else is different', () => {
  const at = 'Places/Earth/', i = new Index(new Map(Object.entries({ [at + 'Earth']: note('world'), [at + 'West/West']: note('region'), [at + 'West/Oak']: note('city'), 'Places/Moon': note('world'), 'Places/Stray': '' })), []);
  assert.equal(i.world, at + 'Earth'); assert.deepEqual(i.around(at + 'West/Oak'), [at + 'West/West']); assert.deepEqual(i.around(at + 'West/West'), []); assert.equal(parentOf(at + 'West/West', i), i.world); assert.ok(!i.isPlace('Places/Stray')); assert.deepEqual(mapsFor(at + 'West/Oak', i), [undefined]);
  assert.equal(pathFor('North', 'region', i.world, i), at + 'North/North'); assert.equal(pathFor('North', 'region', undefined, i), at + 'North/North'); assert.equal(pathFor('Mars', 'world', undefined, i), 'Places/Mars'); assert.deepEqual(moving(at + 'West/West', i.world, i), []); assert.deepEqual(moving(at + 'West/Oak', i.world, i), [[at + 'West/Oak.md', at + 'Oak.md']]); assert.deepEqual(moving(at + 'Earth', undefined, i), []);
  const west = { path: at + 'West/West', name: 'West', type: 'region', within: '' }; assert.equal(pinnedAt(west, .2, .3, [], i)[0]!.as, 'land'); assert.equal(pinnedAt({ ...west, path: at + 'West/Oak', name: 'Oak', type: 'city' }, .2, .3, [], i)[0]!.as, undefined);
});
test('a place moves with all that lies in it', () => {
  const i = vault(); assert.deepEqual(moving('Places/West/Oak', 'Places/East/East', i), [['Places/West/Oak.md', 'Places/East/Oak.md'], ['Places/West/Oak', 'Places/East/Oak']]); assert.deepEqual(moving('Places/West/West', 'Places/East/East', i), [['Places/West', 'Places/East/West']]); assert.deepEqual(moving('Places/West/Oak', 'Places/West/West', i), []);
  assert.throws(() => moving('Places/West/West', 'Places/West/Oak', i)); assert.throws(() => moving('Places/West/West', 'Places/West/West', i));
});
test('a place can go on every map above it', () => {
  const i = vault(); assert.deepEqual(innerOf('Places/West/West', i), { path: 'Places/West/West', name: 'West', map: 'Maps/West.png', km: 900 }); assert.deepEqual(mapsFor('Places/West/Oak/Docks/The Eel', i), [undefined, 'Places/West/West', 'Places/West/Oak']); assert.deepEqual(mapsFor('Places/West/West', i), [undefined]);
  const p = { path: 'Places/West/Oak/Docks', name: 'Docks', type: 'district', within: '' }, one = pinnedAt(p, .2, .3, [{ place: 'Docks', at: [.5, .5] }], i, undefined, 'Places/West/Oak'); assert.deepEqual(one[1], { place: 'Docks', at: [.2, .3], in: 'Oak' });
  assert.equal(placed(one, i).length, 1); assert.equal(placed(one, i, 'Places/West/Oak')[0]!.u, .2); assert.equal(follow(one, 'Places/West/Oak', 'Places/West/Elm', ['Places/West/Elm', 'Places/West/Oak/Docks'])![1]!.in, 'Elm');
});
test('a map and a new parent are written in the note', () => {
  const i = vault(), was = facts('Far/Well', i), x = redated({ ...was, within: 'Places/West/Oak', map: 'Maps/Oak.png', km: 3 }, was, 'Far/Well', 'Well', i); assert.equal(x.changes[0]!.after, '---\ntype: place\nlocation: "[[Oak]]"\nmap: "[[Oak.png]]"\nmap width: 3\n---\n');
  const w = facts('Places/West/West', i); assert.equal(redated({ ...w, map: undefined }, w, w.path, 'West', i).changes[0]!.after, '---\ntype: region\n---\n');
});
test('types of places are one’s own', () => {
  assert.deepEqual(readTypes(writeTypes(DEFAULTS)), DEFAULTS); assert.match(wrongTypes([{ type: 'item', icon: 'town' }])!, /means something else/); assert.match(wrongTypes([DEFAULTS[0]!, DEFAULTS[0]!])!, /two types/);
  try { useTypes([{ type: 'Space Dock', icon: 'harbour' }]); assert.ok(new Index(new Map([['X', note('space dock')]]), []).isPlace('X')); assert.ok(!new Index(new Map([['X', note('city')]]), []).isPlace('X')); } finally { useTypes(); }
});
test('deleting a place takes its pins from every map, and those on its own', () => {
  const i = vault(), pins = [{ place: 'Oak', at: [.1, .1] }, { place: 'Oak', at: [.4, .4], in: 'West' }, { place: 'Docks', at: [.2, .2], in: 'Oak' }, { place: 'Docks', at: [.3, .3], in: 'West' }, { name: 'Oak', at: [.5, .5] }] as Pin[], x = gone('Places/West/Oak', pins, i);
  assert.deepEqual(x.pins, [pins[3], pins[4]]); assert.equal(x.count, 2); assert.equal(x.maps, 2); assert.deepEqual(x.within, ['Places/West/Oak/Docks']);
});
test('a layer can be for the map of one place', () => {
  const one = layerFor('A & "B"', '<!doctype html>\n<title>x</title>'); assert.equal(one, '<!doctype html>\n<meta name="map" content="A &amp; &quot;B&quot;">\n<title>x</title>'); assert.equal(layerOf(one), 'A & "B"'); assert.equal(layerOf(layerFor('C$&', one)), 'C$&'); assert.equal(layerOf('<title>x</title>'), undefined);
});
test('the order of the types is their priority', () => {
  try { useTypes(readTypes('{"types":[{"type":"tower","icon":"tower"},{"type":"forest","icon":""},{"type":"world","icon":"","rank":2},{"type":"city","icon":"city","rank":1}]}')); assert.deepEqual(['world', 'tower', 'forest', 'city', 'odd'].map(orderOf), [0, 1, 2, 3, 4]); assert.deepEqual(pinned(), [1, 3, 4]); assert.deepEqual(['tower', 'city', 'odd'].map(t => look(t)[0]), [1, 3, 4]); } finally { useTypes(); }
});
test('a type without a pin can have a colour and a size of its own', () => {
  try {
    const l = readTypes('{"types":[{"type":"world","icon":""},{"type":"district","icon":"","colour":"#AABBCC","size":1},{"type":"sea","icon":"","size":9},{"type":"city","icon":"city","size":2}]}'); useTypes(l); assert.deepEqual(readTypes(writeTypes(l)), l);
    assert.deepEqual(['district', 'sea', 'city'].map(styled), [{ hue: '#aabbcc', size: 1 }, {}, {}]);
  } finally { useTypes(); }
});
