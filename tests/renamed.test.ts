import assert from 'node:assert/strict';
import { test } from 'node:test';
import { carried, marks, readdressed } from '../src/renamed';

test('what was kept as World Builder goes on as Worldkeep', () => {
  assert.deepEqual(carried('{"pictures":{"World Builder/Website/a.jpg":"World Builder.png 1"},"ribbon":["x"],"homes":{"items":"World Builder/Things"}}'), { pictures: { 'Worldkeep/Website/a.jpg': 'World Builder.png 1' }, homes: { items: 'Worldkeep/Things' } });
  assert.equal(marks('a\n// BEGIN WORLD BUILDER GLOBE\nWORLD BUILDER\n// END WORLD BUILDER GLOBE\n/* END WORLD_BUILDER_STAT_BLOCKS */\n// BEGIN TTRPG'), 'a\n// BEGIN WORLDKEEP GLOBE\nWORLD BUILDER\n// END WORLDKEEP GLOBE\n/* END WORLDKEEP_STAT_BLOCKS */\n// BEGIN TTRPG');
  assert.equal(readdressed('World Builder/Maps/a.png, World Builder/Pins.json, World Builder/other'), 'Worldkeep/Maps/a.png, Worldkeep/Pins.json, World Builder/other');
});
