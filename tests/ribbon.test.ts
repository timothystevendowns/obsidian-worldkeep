import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arranged } from '../src/world/ribbon';

const run = (s: string, known?: string[]) => arranged(s.split(',').map(id => ({ id })), x => x.id.startsWith('Open the ') ? x.id : undefined, known).map(x => x.id).join();
test('the world and the timeline lead Worldkeep’s buttons, once', () => {
  assert.equal(run('Open the items,Open the lore,search,Open the world,Open the timeline,graph'), 'Open the world,Open the timeline,search,Open the items,Open the lore,graph');
  const known = ['Open the world', 'Open the timeline', 'Open the items']; assert.equal(run('search,Open the items,Open the world,Open the timeline', known), 'search,Open the items,Open the world,Open the timeline');
  assert.equal(run('Open the days and events,Open the world,Open the timeline,search,Open the items', known), 'Open the world,Open the timeline,Open the days and events,search,Open the items');
  assert.equal(run('Open the new,Open the world,Open the timeline,search,Open the items', known), 'Open the world,Open the timeline,Open the items,search,Open the new');
});
