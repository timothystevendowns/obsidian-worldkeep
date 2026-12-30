import assert from 'node:assert/strict';
import { test } from 'node:test';
import { campaign, campaigns, nextName, nothing, rewritten, short } from '../src/world/campaigns';
import { Index } from '../src/world/index';
import { blank, parse, played, refreshed, sessionHome, write } from '../src/world/sessions';

const OLD = 'Playing The Game/Campaigns And One Shots/', session = (n: number, c: string, more = '') => `---\ntype: session\nsession: ${n}\ndate: 2026-01-0${n}\ncampaign: "[[${c}]]"\ntitle: "Night ${n}"\ncharacters:\n  - "[[Ann]]"\nxp: 0\n---\n${more}## Who played\n| Character | Player | XP |\n| --- | --- | ---: |\n| [[Ann]] |  | 0 |\n\n## XP\nNo XP recorded.\n`;
const FIRST = '---\ntype: campaign\n---\n![[Splash.png]]\n\nA war.\n## Themes\nLoss.\n## Player Characters\n[[Ann]]\n![[Ann.png|80]]\n\n[[Bob]]\n\n## Prominent NPCs\n- none\n## Players\n- [[Meg]]\n';
const vault = (more: Record<string, string> = {}) => new Index(new Map(Object.entries({
  [OLD + 'Campaigns And One Shots']: 'All.', [OLD + 'Campaign 01 - War']: FIRST, [OLD + 'One Shot 02 - Ice']: '---\ntype: one shot\n---\nCold.\n', 'Games/The Long Road': '---\ntype: campaign\n---\nFar.\n', 'Games/A Night Out': '---\ntype: One Shot\n---\n', 'Playing The Game/Players/Meg': '---\ntype: player\n---\n- [[Ann]]\n', 'Playing The Game/Players/Players': 'All.', 'People/Tim': '---\ntype: player\n---\n',
  'Games/Road/Session 003 - Night 3': session(3, 'The Long Road'), 'Playing The Game/Sessions/Session 001 - Night 1': session(1, 'Campaign 01 - War'), 'Cast/Ann': '---\ntype: character\n---\n![[Ann.png]]\n', 'Cast/Bob': '---\ntype: character\n---\n', 'Cast/Cy': '---\ntype: character\n---\n![[Cy.png]]\n', ...more,
})), []);
test('campaigns, one shots, sessions and players are found by their type', () => {
  const i = vault({ [OLD + 'Campaign 09 - Lost']: 'No type.' }), p = played(i); assert.deepEqual(campaigns(i).map(c => [c.name, c.one]), [['A Night Out', true], ['Campaign 01 - War', false], ['One Shot 02 - Ice', true], ['The Long Road', false]]);
  assert.deepEqual(p.sessions.map(n => n.session.number), [1, 3]); assert.deepEqual(p.players, ['Meg', 'Tim']); assert.equal(p.cast.find(m => m.name === 'Ann')!.player, 'Meg'); assert.deepEqual(p.ones, ['A Night Out', 'One Shot 02 - Ice']);
  assert.equal(i.kindOf('Games/The Long Road'), 'Campaigns'); assert.equal(sessionHome(i, 'The Long Road'), 'Games/The Long Road/'); assert.equal(sessionHome(new Index(new Map(), []), 'X'), 'Campaigns/X/'); assert.equal(blank(p, '2026-02-02').campaign, 'The Long Road'); assert.equal(blank(p, '2026-02-02', 'A Night Out').campaign, 'A Night Out');
});
test('a campaign’s note only changes where it is changed', () => {
  const i = vault(), c = campaign(OLD + 'Campaign 01 - War', i), to = (x: object) => rewritten(FIRST, c, { ...c, ...x }, i);
  assert.deepEqual([c.picture, c.text, c.characters, c.npcs, c.players, c.rest], ['Splash.png', 'A war.', ['Ann', 'Bob'], [], ['Meg'], '## Themes\nLoss.']); assert.equal(to({}), FIRST); assert.equal(to({ text: 'A long war.' }), FIRST.replace('\n\nA war.', '\nA long war.'));
  assert.equal(to({ characters: ['Bob', 'Cy'] }), FIRST.replace('[[Ann]]\n![[Ann.png|80]]\n\n', '').replace('[[Bob]]\n\n', '[[Bob]]\n\n[[Cy]]\n![[Cy.png|80]]\n\n')); assert.equal(to({ npcs: ['Cy'] }), FIRST.replace('- none\n', '[[Cy]]\n![[Cy.png|80]]\n\n')); assert.equal(to({ players: ['Meg', 'Tim'] }), FIRST + '- [[Tim]]\n'); assert.equal(to({ one: true }), FIRST.replace('type: campaign', 'type: one shot'));
  const n = nothing(); assert.equal(rewritten('', n, { ...n, name: 'New', text: 'Hi.', characters: ['Cy'], players: ['Tim'] }, i), '---\ntype: campaign\n---\nHi.\n\n## Player Characters\n[[Cy]]\n![[Cy.png|80]]\n\n## Players\n- [[Tim]]\n');
  assert.equal(nextName(campaigns(vault()).filter(c => c.name.includes('War')), false), 'Campaign 02 - '); assert.equal(nextName(campaigns(i), false), ''); assert.equal(short('Campaign 06 - The Waste'), '6. The Waste');
});
test('a session’s story is kept, and its campaign lists it', () => {
  const t = session(1, 'Campaign 01 - War', '## What happened\nThey met.\n\n'), s = parse(t)!; assert.equal(s.story, 'They met.'); assert.equal(write(s, t), t); assert.equal(write({ ...s, story: undefined }, t), t); assert.equal(write({ ...s, story: 'They fought.\n## Then' }, t), t.replace('They met.', 'They fought.\n### Then')); assert.equal(write({ ...s, story: '' }, t), session(1, 'Campaign 01 - War'));
  const c = refreshed(vault()).find(c => c.path === 'Games/The Long Road.md')!; assert.match(c.after!, /## Sessions\n[^]*\[\[Session 003 - Night 3\\\|Night 3\]\]/);
});
