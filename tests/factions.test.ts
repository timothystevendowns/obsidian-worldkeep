import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hall, moving, parentOf, tree } from '../src/world/atlas';
import { choices } from '../src/world/entry';
import { FACTION_DEFAULTS, readFactionTypes, signOf, useFactionTypes, wrongFactionTypes, writeFactionTypes } from '../src/world/factions';
import { Index } from '../src/world/index';
import { step, words } from '../src/world/movement';
import { rewritten, nothing, thing } from '../src/world/things';
import { religions } from '../src/world/towns';

const note = (kind: string, more = '') => `---\ntype: faction\nkind: ${kind}\n${more}---\nTold.\n`;
const vault = () => new Index(new Map(Object.entries({
  'Factions/Factions': '- [[Red]]\n', 'Factions/Armies/Armies': '', 'Factions/Armies/Red': note('army'), 'Factions/Armies/Blue': note('army', 'part of: "[[Red]]"\n'), 'Factions/Old': 'No type yet.', 'Factions/Faith/Sun Church/Sun Church': note('religion'), 'Factions/Faith/Sun Church/Sol': note('god'), 'Lore/Hill': note('culture'), 'Locations/Factory': '---\ntype: city\n---\n', 'Factions/War': '---\ntype: event\n---\n',
})), []);
test('factions are found by their type, and nest like places', () => {
  const i = vault(), all = i.labelled('factions'); assert.deepEqual(all, ['Factions/Armies/Blue', 'Factions/Armies/Red', 'Factions/Faith/Sun Church/Sol', 'Factions/Faith/Sun Church/Sun Church', 'Lore/Hill']);
  assert.equal(parentOf('Factions/Armies/Blue', i), 'Factions/Armies/Red'); assert.equal(parentOf('Factions/Faith/Sun Church/Sol', i), 'Factions/Faith/Sun Church/Sun Church'); assert.deepEqual(tree(i, all).get(''), ['Lore/Hill', 'Factions/Armies/Red', 'Factions/Faith/Sun Church/Sun Church']);
  assert.equal(i.kindOf('Lore/Hill'), 'Factions'); assert.ok(!i.isPlace('Factions/Armies/Red') && !i.isLore('Lore/Hill') && i.isPlace('Locations/Factory'));
});
test('new ones go with their sort, and one moves with all that is part of it', () => {
  const i = vault(); assert.equal(hall(i, 'army'), 'Factions/Armies/'); assert.equal(hall(i, 'religion'), 'Factions/Faith/'); assert.equal(hall(i, 'guild'), 'Factions/'); assert.equal(hall(i, 'culture'), 'Factions/');
  assert.deepEqual(moving('Factions/Faith/Sun Church/Sun Church', 'Factions/Armies/Red', i, hall(i)), [['Factions/Faith/Sun Church', 'Factions/Armies/Red/Sun Church']]);
});
test('what a faction’s note says, and what it is offered as', () => {
  const i = vault(), t = thing('Factions/Armies/Blue', i); assert.deepEqual([t.kind, t.within, t.text], ['army', 'Factions/Armies/Red', 'Told.']); assert.equal(rewritten('factions', '', nothing(), { ...nothing(), kind: 'guild', text: 'New.' }), '---\ntype: faction\nkind: guild\n---\nNew.\n');
  const of = (n: string) => choices(i).find(c => c.name === n)!.detail; assert.deepEqual(['Red', 'Sol', 'Sun Church', 'Hill'].map(of), ['Faction', 'Religion or god', 'Religion or god', 'Culture']); assert.deepEqual(religions(i), [{ name: 'Sun Church', group: 'Sun Church' }, { name: 'Sol', group: 'Sun Church' }]);
  const says = (who: string) => words([step(`- [[${who}]] arrives [[Factory]] | foot`, 1, i)!])[0]; assert.match(says('Red')!, /\[\[Red\]\] arrive at/); assert.match(says('Sol')!, /\[\[Sol\]\] arrives at/);
});
test('types of factions are one’s own', () => {
  assert.deepEqual(readFactionTypes(writeFactionTypes(FACTION_DEFAULTS)), FACTION_DEFAULTS); assert.match(wrongFactionTypes([FACTION_DEFAULTS[0]!, FACTION_DEFAULTS[0]!])!, /two types/); try { useFactionTypes([{ type: 'Gang', icon: 'skull' }]); assert.equal(signOf('gang'), 'skull'); assert.equal(signOf('army'), 'crown'); } finally { useFactionTypes(); }
});
