import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deeper, lab, pair } from '../src/world/palette';

const N = 32, picture = (at: (x: number, y: number) => number[]) => Array.from({ length: N * N }, (_, i) => at(i % N, Math.floor(i / N))).flat(), nums = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const near = (a: string, b: number[], most = 0.1) => { const [x, y] = [lab(...nums(a) as [number, number, number]), lab(...b as [number, number, number])], d = Math.hypot(x[1] - y[1], x[2] - y[2]); assert.ok(d < most, `${a} is ${d.toFixed(3)} from ${b}`); };
test('two strong colours are both chosen, over a larger grey', () => {
  const p = pair(picture((x, y) => y < 12 ? [120, 120, 122, 255] : x < 18 ? [190, 40, 40, 255] : [40, 80, 190, 255]), N).sort((a, b) => nums(b)[0]! - nums(a)[0]!); near(p[0]!, [190, 40, 40]); near(p[1]!, [40, 80, 190]);
});
test('one colour blends into another shade of it', () => { const [a, b] = pair(picture(() => [60, 150, 70, 255]), N); near(a, [60, 150, 70]); near(b, [60, 150, 70]); assert.notEqual(a, b); });
test('a dark picture still gives colours that can be seen', () => { const [a] = pair(picture(() => [8, 10, 30, 255]), N); assert.ok(lab(...nums(a) as [number, number, number])[0] > 0.5); });
test('what is clear, or outside the circle, is not counted', () => {
  assert.deepEqual(pair(picture(() => [0, 0, 0, 0]), N), ['#8a8f98', '#4a4e57']); const [a, b] = pair(picture((x, y) => Math.hypot(x + .5 - 16, y + .5 - 16) > 16 ? [0, 255, 0, 255] : [190, 40, 40, 255]), N); near(a, [190, 40, 40]); near(b, [190, 40, 40]);
});
test('a deeper shade is darker', () => assert.ok(lab(...nums(deeper('#f3914c')) as [number, number, number])[0] < lab(243, 145, 76)[0]));
