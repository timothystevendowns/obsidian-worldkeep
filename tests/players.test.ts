import assert from 'node:assert/strict';
import { test } from 'node:test';
import { erasing, forgotten } from '../src/world/erase';
import { Index } from '../src/world/index';
import { player, players, rewritten, rows, theirs } from '../src/world/players';
import { played } from '../src/world/sessions';

const NOTE = '---\ntype: player\n---\n## Campaigns\n- Campaign 01 - War\n\t- [[Ann]]\n\t- [[Bob]]\n- [[Road]]\n\t- A Horde\n## One Shots\n- One Shot 02 - Ice\n\t- [[Cy]], [[Bob]]';
const session = '---\ntype: session\nsession: 1\ndate: 2026-01-01\ncampaign: "[[Road]]"\ntitle: "Night"\ncharacters:\n  - "[[Ann]]"\nxp: 0\n---\n## Who played\n| Character | Player | XP |\n| --- | --- | ---: |\n| [[Ann]] | [[Meg]] | 0 |\n';
const vault = (more: Record<string, string> = {}) => new Index(new Map(Object.entries({ 'P/Meg': NOTE, 'G/Road/Road': '---\ntype: campaign\n---\n', 'G/Road/Session 001 - Night': session, 'C/Ann': '---\ntype: character\n---\n', 'C/Bob': '---\ntype: character\n---\n', 'C/Cy': '---\ntype: character\n---\n', 'L/Darth': '---\ntype: city\n---\n', ...more })), []);
test('a player’s note tells what they played, with what the sessions tell', () => {
  const i = vault(), p = player('P/Meg', i); assert.equal(players(i).length, 1); assert.deepEqual(p.played.map(x => x.characters.length), [2, 1, 2]); assert.deepEqual(theirs('P/Meg', i), ['Ann', 'Bob', 'Cy', 'Bob']);
  assert.deepEqual(rows(p, played(i), i).map(r => [r.campaign, r.one, r.characters.map(c => c.name).join(), r.sessions]), [['Campaign 01 - War', false, 'Ann,Bob', 0], ['Road', false, 'A Horde,Ann', 1], ['One Shot 02 - Ice', true, 'Cy,Bob', 0]]);
});
test('only what changes in a player’s note is written', () => {
  const i = vault(), p = player('P/Meg', i), to = (x: object) => rewritten(NOTE, p, { ...p, ...x }, i); assert.equal(to({}), NOTE);
  assert.equal(to({ text: 'Likes [[Darth]].', picture: 'Meg.png' }), NOTE.replace('---\n## C', '---\n![[Meg.png]]\nLikes [[Darth]].\n## C') + '\n');
  assert.equal(to({ played: [p.played[0], { ...p.played[1]!, characters: ['Cy'] }, p.played[2]] }), NOTE.replace('\t- A Horde', '\t- [[Cy]]') + '\n'); assert.equal(to({ played: [p.played[2]] }), '---\ntype: player\n---\n' + NOTE.slice(NOTE.indexOf('## One')) + '\n');
  const none = { ...p, path: '', text: '', picture: undefined, played: [] }; assert.equal(rewritten('', none, { ...none, played: [p.played[2]!, { campaign: 'Road', characters: ['Ann'] }] }, i), '---\ntype: player\n---\n## Campaigns\n- [[Road]]\n\t- [[Ann]]\n## One Shots\n- One Shot 02 - Ice\n\t- [[Cy]]\n\t- [[Bob]]\n');
  // Someone who is only written about isn't someone they played.
  assert.deepEqual(theirs('P/Meg', vault({ 'P/Meg': NOTE.replace('## Camp', 'Knows [[Dee]].\n## Camp') })).includes('Dee'), false);
});
test('deleting someone takes out where they were, and leaves those who went along', () => {
  const day = 'A tale of [[Ann]].\n\n## Movement\n- [[Ann]] leaves [[Darth]] | horse\n- [[Bob]] is with [[Ann]]\n- [[Cy]] arrives [[Darth]] with [[Ann]]\n## Span\n- [[Ann]] is born in [[Darth]]\n', x = forgotten('C/Ann', day, 1, vault());
  assert.equal(x.count, 4); assert.equal(x.text, 'A tale of [[Ann]].\n\n## Movement\n- [[Cy]] arrives [[Darth]] | foot\n'); assert.equal(forgotten('C/Bob', 'Nothing.', 1, vault()).text, 'Nothing.');
});
test('a campaign goes with its sessions, and only then', () => {
  const i = vault(), { changes, says } = erasing('G/Road/Road', i, []); assert.deepEqual(changes.filter(c => c.after == null).map(c => c.path).sort(), ['G/Road/Road.md', 'G/Road/Session 001 - Night.md']); assert.match(says.join(' '), /Its 1 session goes with it/);
  assert.deepEqual(erasing('G/Road/Session 001 - Night', i, []).changes.filter(c => c.after == null).length, 1); assert.throws(() => erasing('G/None', i, []), /isn’t in the vault/);
  const kill = vault({ 'G/Road/Session 001 - Night': session + '\n## XP\n| Monster or goal | Kind | Number | XP each | Total | Per character | Shared by |\n| --- | --- | ---: | ---: | ---: | ---: | --- |\n| [[Rat]] | Monster | 1 | 10 | 10 | 10 | Everyone |\n', 'B/Rat': '---\ntype: stat block\nxp: 10\n---\n' }); assert.throws(() => erasing('B/Rat', kill, []), /is in 1 session/);
});
