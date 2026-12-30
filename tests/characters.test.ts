import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calendar, plainCalendars, use, WorldDate } from '../src/world/calendar';
import { address, changes, home, people, person, rewritten, words, type Person } from '../src/world/characters';
import { turned } from '../src/world/features';
import { Index } from '../src/world/index';

const ann = `---
species: "[[Elf]]"
type: character
player: NPC
colour: "#362132"
---
Ann lives in [[Oakham]].

![[Ann.png]]

## Species
- [[Elf]] (half)
## Locations
- [[Oakham]]
- Ann grows up in [[Ashby]] and then [[Oakham]].
## Dates
- Birth [[1300-01-02]].
## Campaigns And One Shots
- [[Campaign 01 - First]]

![[Stat Block - Ann#Stat Block]]
`;
const vault = (more: Record<string, string> = {}) => { use(plainCalendars() as Calendar[]); return new Index(new Map(Object.entries({
  'Characters/Characters': 'The list.', 'Characters/Untold': 'No type.', 'Characters/Ann': ann, 'People/Bob': '---\ntype: character\n---\nBob.\n', 'Lore/Elf': '---\ntype: lore\n---\nElves.', 'Locations/Oakham/Oakham': '---\ntype: town\n---\nA town.', 'Locations/Ashby': '---\ntype: town\n---\nA town.', 'Playing The Game/Bestiary/Stat Block - Ann': '---\ntype: stat block\n---\n## Stat Block\n', 'Playing The Game/Bestiary/Stat Block - Wolf': '---\ntype: stat block\n---\n## Stat Block\n',
  'Days/1300-01-02': '---\ntype: day\nday: 1300-01-02\n---\n## Span\n- [[Ann]] is born in [[Oakham]]\n', ...more })), []); };
const at = (d: string) => WorldDate.of(vault({ [`Days/${d}`]: `---\ntype: day\nday: ${d}\n---\n` }).days.get(`Days/${d}`)!.n);
const like = (p: Person, x: Partial<Person>): Person => ({ ...p, ...x });

test('a character is any note with the label, wherever it is', () => {
  // A folder called Characters makes nobody a character.
  const i = vault({ 'Characters/Rex': '---\ntype: pet\n---\n', 'Lore/Cat': '---\ntype: "Character"\n---\n', 'Lore/Dog': 'A dog.' }); assert.deepEqual(i.characters, ['Characters/Ann', 'Lore/Cat', 'People/Bob']);
  assert.equal(home(vault({ 'People/Cy': '---\ntype: character\n---\n' })), 'People/'); assert.equal(home(new Index(new Map(), [])), 'Characters/');
});
test('everything is on until it is turned off, along with what is made from it', () => {
  assert.ok(Object.values(turned()).every(Boolean)); const o = turned({ sessions: false, world: false }); assert.deepEqual([o.sessions, o.statistics, o.world, o.places, o.timeline, o.characters, o.beasts], [false, false, false, false, true, true, true]);
});
test('a character’s note is read whole', () => {
  const p = person('Characters/Ann', vault()); assert.deepEqual(p.species, ['Elf']); assert.deepEqual(p.places, ['Oakham', 'Ashby']); assert.deepEqual(p.players, [words('NPC')]); assert.equal(p.portrait, 'Ann.png'); assert.equal(p.colour, '#362132');
  assert.equal(p.about, 'Ann lives in [[Oakham]].'); assert.equal(p.born.day?.name, '1300-01-02'); assert.equal(p.born.place, 'Oakham'); assert.deepEqual(p.beasts, ['Playing The Game/Bestiary/Stat Block - Ann']); assert.equal(rewritten(ann, p, p, vault()), ann);
});
test('only what changes is written', () => {
  const i = vault(), p = person('Characters/Ann', i), to = (x: Partial<Person>) => rewritten(ann, p, like(p, x), i);
  assert.equal(to({ places: ['Oakham'] }), ann.replace('up in [[Ashby]]', 'up in Ashby')); assert.equal(to({ places: ['Oakham', 'Ashby', 'Elf'] }), ann.replace('[[Oakham]].\n## Dates', '[[Oakham]].\n- [[Elf]]\n## Dates'));
  assert.equal(to({ species: [] }), ann.replace('species: "[[Elf]]"\n', '').replace('## Species\n- [[Elf]] (half)\n', '')); assert.equal(to({ beasts: [] }), ann.replace('\n![[Stat Block - Ann#Stat Block]]', ''));
  assert.match(to({ beasts: [...p.beasts, 'Playing The Game/Bestiary/Stat Block - Wolf'] }), /## Stat Block\n!\[\[Stat Block - Wolf#Stat Block\]\]\n$/);
  const s = to({ sheets: [{ name: 'Ann.pdf', file: 'Ann.pdf' }, { name: 'D&D Beyond', url: 'https://www.dndbeyond.com/characters/1' }] }); assert.match(s, /## Character Sheet\n!\[\[Ann.pdf\]\]\n- \[D&D Beyond\]\(https:\/\/www.dndbeyond.com\/characters\/1\)\n/);
  const j = vault({ 'Characters/Ann': s }), q = person('Characters/Ann', j); assert.equal(q.sheets.length, 2); assert.equal(rewritten(s, q, like(q, { sheets: [] }), j).replace(/\n+/g, '\n'), ann.replace(/\n+/g, '\n'));
  assert.equal(to({ about: 'New.' }), ann.replace('Ann lives in [[Oakham]].', 'New.')); assert.equal(to({ portrait: 'B.png' }), ann.replace('Ann.png', 'B.png')); assert.equal(to({ portrait: undefined }).includes('.png'), false);
});
test('births and deaths go on the timeline, and move', () => {
  const i = vault(), p = person('Characters/Ann', i), get = (c: { path: string; after?: string }[], d: string) => c.find(x => x.path === `Days/${d}.md`);
  const died = changes(p, like(p, { died: { day: at('1340-05-06'), place: 'Ashby' } }), p.path, i).changes; assert.match(get(died, '1340-05-06')!.after!, /## Span\n- \[\[Ann\]\] dies in \[\[Ashby\]\]\n$/);
  const moved = changes(p, like(p, { born: { day: at('1301-01-02'), place: 'Oakham' } }), p.path, i).changes; assert.match(get(moved, '1301-01-02')!.after!, /- \[\[Ann\]\] is born in \[\[Oakham\]\]/); assert.match(moved.find(c => c.path === 'Characters/Ann.md')!.after!, /- Birth \[\[1301-01-02\]\]\./);
  const same = changes(p, like(p, { born: { ...p.born, place: 'Ashby' } }), p.path, i).changes; assert.match(get(same, '1300-01-02')!.after!, /is born in \[\[Ashby\]\]/);
  const after = i.with(moved); assert.equal(person('Characters/Ann', after).born.day?.name, '1301-01-02'); assert.equal(people(after).length, 2);
});
test('addresses', () => {
  assert.equal(address('dndbeyond.com/characters/1'), 'https://dndbeyond.com/characters/1'); assert.equal(address('javascript:alert(1)'), undefined); assert.equal(address('a sheet'), undefined); assert.equal(address('https://a.b/c(d)'), 'https://a.b/c%28d%29');
});
