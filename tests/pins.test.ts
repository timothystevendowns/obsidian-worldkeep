import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Pin, follow, read, write } from '../src/world/pins';

const pin = (place: string): Pin => ({ place, at: [0.5, 0.25] }), places = (l: Pin[] | null) => l && l.map(p => p.place ?? p.name);
const text = '{\n  "pins": [\n    {"place": "The Waste", "at": [0.5, 0.2], "as": "land"},\n    {"name": "Náuva’s \\"Inn\\"", "at": [0.49327, 0.1508]}\n  ]\n}\n';

test('writes the file just as the Mac app does', () => assert.equal(write(read(text)), text));
test("a file that isn't one is refused", () => { assert.throws(() => read('x')); assert.throws(() => read('{"pins":[{"at":[1,2]}]}')); });

test('a pin follows its note to a new name', () => {
  assert.deepEqual(places(follow([pin('Darth'), pin('Tully'), { name: 'Darth', at: [0, 0] }], 'L/Darth/Darth', 'L/Darth/Old Darth', ['L/Darth/Old Darth', 'L/Tully'])), ['Old Darth', 'Tully', 'Darth']);
  assert.deepEqual(places(follow([pin('darth'), pin('Darth')], 'L/Darth', 'L/Dorth', ['L/Dorth'])), ['Dorth', 'Dorth']);
});
test('moving a note to another folder needs no change, unless its path was written', () => {
  assert.equal(follow([pin('Darth')], 'A/Darth', 'B/Darth', ['B/Darth']), null);
  assert.deepEqual(places(follow([pin('A/Inn'), pin('Inn')], 'A/Inn', 'Z/Q/Inn', ['Z/Q/Inn', 'B/Inn'])), ['Z/Q/Inn', 'Z/Q/Inn']);
});
test('a name that another note has too is written as a path', () => {
  assert.deepEqual(places(follow([pin('Darth')], 'L/M/Darth', 'L/M/Inn', ['L/M/Inn', 'L/Inn'])), ['L/M/Inn']);
});
test('a note that takes a name from another leaves its pin alone', () => {
  assert.deepEqual(places(follow([pin('Inn'), pin('Darth')], 'Darth', 'Inn', ['Inn', 'L/Inn'])), ['L/Inn', 'Inn']);
});
test('pins without a note that is there stay as they are', () => assert.equal(follow([pin('Gone')], 'A', 'B', ['B']), null));
test('a folder of notes, renamed one after the other', () => {
  const now = ['New/New', 'New/Shop'];
  let pins = [pin('Old'), pin('Old/Shop')];
  pins = follow(pins, 'Old/Old', 'New/New', now) ?? pins; pins = follow(pins, 'Old/Shop', 'New/Shop', now) ?? pins;
  assert.deepEqual(places(pins), ['New', 'Shop']);
});
