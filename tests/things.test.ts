import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Index } from '../src/world/index';
import { home, nothing, pictureName, rewritten, thing, things } from '../src/world/things';

const vault = (more: Record<string, string> = {}) => new Index(new Map(Object.entries({
  'Items/Items': 'All of them.', 'Items/Bare': 'No type.', 'Items/Spear': '---\ntype: item\n---\nCarried by [[Ann]].\n\n![[Spear.png|300]]\n\nIt hums.\n## Overview\nOld.\n', 'Items/Wand': '---\ntype: item\n---\n![[Wand.png]]\nA wand.\n',
  'Lore/Tower': '---\ntype: teleport tower\n---\nTall.\n', 'Lore/War': '---\ntype: event\n---\nLong.\n', 'Lore/Moon': '---\ntype: lore\n---\nRound.\n', 'Far/Off/Cup': '---\ntype: Item\nkind: cup\nowner: "[[Ann]]"\nplaces: ["[[Oak|The Oak]]", "[[Elm]]"]\n---\nA cup.\n', 'Items/Myth': '---\ntype: lore\n---\nOld.\n', ...more,
})), []);
test('items and lore are found by their type, and never by their folder', () => {
  const i = vault(); assert.deepEqual(i.labelled('items'), ['Far/Off/Cup', 'Items/Spear', 'Items/Wand']); assert.deepEqual(i.labelled('lore'), ['Items/Myth', 'Lore/Moon']);
  assert.equal(i.kindOf('Far/Off/Cup'), 'Items'); assert.equal(i.kindOf('Items/Myth'), 'Lore'); assert.equal(i.kindOf('Lore/War'), 'Events');
  assert.equal(home('items', i), 'Items/'); assert.equal(home('lore', new Index(new Map(), [])), 'Lore/');
});
test('a thing is read whole and only changes where it is changed', () => {
  const i = vault(), cup = thing('Far/Off/Cup', i), spear = thing('Items/Spear', i), wand = thing('Items/Wand', i), t = i.text('Items/Spear');
  assert.deepEqual([cup.kind, cup.owners, cup.places], ['cup', ['Ann'], ['Oak|The Oak', 'Elm']]); assert.equal(spear.picture, 'Spear.png'); assert.equal(spear.text, 'Carried by [[Ann]].\n\nIt hums.\n## Overview\nOld.');
  for (const s of ['items', 'lore'] as const) for (const x of things(s, i)) assert.equal(rewritten(s, i.text(x.path), x, x), i.text(x.path));
  assert.equal(rewritten('items', t, spear, { ...spear, picture: 'New.png' }), t.replace('Spear.png', 'New.png').replace('|300]]\n\n', '|300]]\n')); assert.equal(rewritten('items', t, spear, { ...spear, text: spear.text + ' More.' }).trim(), t.replace('|300]]\n\n', '|300]]\n').trim() + ' More.');
  assert.equal(rewritten('items', t, spear, { ...spear, picture: undefined }), '---\ntype: item\n---\n' + spear.text + '\n'); assert.equal(rewritten('items', i.text('Items/Wand'), wand, { ...wand, text: 'A rod.' }), '---\ntype: item\n---\n![[Wand.png]]\nA rod.\n');
  assert.equal(rewritten('items', i.text('Items/Wand'), wand, { ...wand, kind: 'wand: rare', owners: ['Ann', '\nThe king'] }), '---\ntype: item\nkind: "wand: rare"\nowners:\n  - "[[Ann]]"\n  - "The king"\n---\n![[Wand.png]]\nA wand.\n');
  assert.equal(rewritten('items', i.text(cup.path), cup, { ...cup, owners: [] }), '---\ntype: Item\nkind: cup\nplaces: ["[[Oak|The Oak]]", "[[Elm]]"]\n---\nA cup.\n');
});
test('a new thing is labelled', () => {
  const n = nothing(); assert.equal(rewritten('lore', '', n, { ...n, name: 'Tide', kind: 'myth', text: 'It rises.', picture: 'a.png', places: ['Oak'] }), '---\ntype: lore\nkind: myth\nplaces:\n  - "[[Oak]]"\n---\n![[a.png]]\nIt rises.\n'); assert.equal(rewritten('items', '', n, { ...n, name: 'Cup' }), '---\ntype: item\n---\n');
  assert.equal(pictureName('Item', 'Cup', 'png', ['A/Image - Item - Cup.png']), 'Image - Item - Cup 2.png'); assert.equal(pictureName('Item', 'Cup', 'png', []), 'Item - Cup.png');
});
test('an item keeps its tokens and colours apart from its words', () => {
  const at = (t: string) => new Index(new Map([['Items/Crown', t]]), []), t0 = '---\ntype: item\n---\n![[Crown.png]]\nA crown.\n', was = thing('Items/Crown', at(t0)), t1 = rewritten('items', t0, was, { ...was, tokens: ['Token - Crown.png'], colour: '#aa8833', second: '#442211' });
  assert.match(t1, /\ncolour: "#aa8833"\nsecondary colour: "#442211"\n---\n!\[\[Crown\.png\]\]\nA crown\.\n\n## Tokens\n!\[\[Token - Crown\.png\]\]\n$/); const now = thing('Items/Crown', at(t1)); assert.deepEqual([now.text, now.picture, now.tokens, now.colour, now.second], ['A crown.', 'Crown.png', ['Token - Crown.png'], '#aa8833', '#442211']);
  assert.match(rewritten('items', t1, now, { ...now, text: 'An old crown.' }), /!\[\[Crown\.png\]\]\nAn old crown\.\n\n## Tokens\n!\[\[Token - Crown\.png\]\]\n$/); assert.equal(rewritten('items', t1, now, { ...now, tokens: [], colour: undefined, second: undefined }).replace(/(secondary )?colour:\n/g, '').trimEnd(), t0.trimEnd());
  // Without a picture, a token isn't taken for one.
  const bare = thing('Items/Crown', at('---\ntype: item\n---\n## Tokens\n![[Token - Crown.png]]\n')); assert.deepEqual([bare.picture, bare.text, bare.tokens.length], [undefined, '', 1]);
});
