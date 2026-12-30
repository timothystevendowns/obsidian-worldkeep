import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Assets from '../src/world/assets';
import { ground, hall, root } from '../src/world/atlas';
import { choices } from '../src/world/entry';
import { over } from '../src/world/homes';
import { Index } from '../src/world/index';
import { noteOf, place } from '../src/world/records';

const vault = (l: Record<string, string>, files: string[] = []) => new Index(new Map(Object.entries(l).map(([p, t]) => [p, t && `---\ntype: ${t}\n---\n`])), files), now = () => [Assets.MAPS, Assets.LAYERS, Assets.WEB, Assets.TOKENS];
const NEW = ['Worldkeep/Maps/', 'Worldkeep/Map Layers/', 'Worldkeep/Website/', 'Worldkeep/Tokens'];
test('its own files are in one folder, and older ones are used where they are until they move', () => {
  Assets.settle([]); assert.deepEqual(now(), NEW); assert.deepEqual(Assets.moves(['Admin/Images/Other/a.png']), []);
  const old = ['Admin/Images/Maps/a.png', 'Admin/Images/Maps/Globe Web/b.jpg', 'Admin/Images/Tokens/c.png']; Assets.settle(old);
  assert.deepEqual(now(), ['Admin/Images/Maps/', NEW[1], 'Admin/Images/Maps/Globe Web/', 'Admin/Images/Tokens']); assert.deepEqual(Assets.moves(old).map(m => m[1]), ['Worldkeep/Website', 'Worldkeep/Tokens', 'Worldkeep/Maps']);
  Assets.settle(['Admin/Images/Maps/Globe Web/b.jpg', 'Worldkeep/Tokens/c.png']); assert.equal(Assets.MAPS, NEW[0]); assert.equal(Assets.TOKENS, NEW[3]); Assets.settle([]);
});
test('no folder means anything: only the type counts', () => {
  const v = vault({ 'Admin/Ann': 'character', 'Admin/Oak': 'town', 'Admin/Wolf': 'stat block', 'Playing The Game/Fox': 'stat block', 'Locations/Plain': '', 'Characters/Bob': '' });
  assert.deepEqual(v.characters, ['Admin/Ann']); assert.deepEqual(v.places, ['Admin/Oak']); assert.equal(noteOf(v, 'monster', 'Wolf'), 'Admin/Wolf'); assert.equal(noteOf(v, 'monster', 'Fox'), 'Playing The Game/Fox'); assert.equal(v.find('Ann'), 'Admin/Ann');
  assert.deepEqual(choices(v).map(c => c.name), ['Ann', 'Oak', 'Wolf', 'Fox']);
});
test('new notes go with the others, and a new world gets folders with plain names', () => {
  const none = vault({}); assert.deepEqual([root(none), ground(none), hall(none), place('monster', 'Wolf', none), place('goal', 'Win', none)], ['Places/', 'Places/', 'Factions/', 'Beasts/Stat Block - Wolf', 'Goals/Goal - Win']);
  const v = vault({ 'Land/World/World': 'world', 'Land/World/Oak': 'town', 'Who/Guilds/A': 'faction', 'Who/Cults/B': 'faction', 'Things/Fights/Wolf': 'stat block' }); assert.deepEqual([root(v), ground(v), hall(v), place('monster', 'Fox', v)], ['Land/', 'Land/World/', 'Who/', 'Things/Fights/Stat Block - Fox']);
  assert.equal(over(['A', 'B'], 'X/'), ''); assert.equal(over(['A/1', 'B/2'], 'X/'), 'X/'); assert.equal(over(['A/B/1', 'A/B/2', 'A/3'], 'X/'), 'A/');
});
