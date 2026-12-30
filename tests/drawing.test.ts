import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Drawing, along, blank, Spots, continents, drawn, isStamp, kept, squiggle, step, tidy, under, within } from '../src/world/drawing';

const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0)), PNG = bytes('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
const seeded = (s: number) => () => (s = s * 16807 % 2147483647) / 2147483647;
test('every brush has a shape of its own, and covers about as much', () => {
  const shapes = Array.from({ length: 60 }, (_, i) => squiggle(seeded(i + 1))); assert.equal(new Set(shapes.map(s => s.join())).size, 60);
  for (const s of shapes) { let a = 0; for (let i = 0; i < s.length; i += 2) { const j = (i + 2) % s.length; a += s[i]! * s[j + 1]! - s[j]! * s[i + 1]!; } assert.ok(Math.abs(Math.abs(a / 2) - Math.PI) < 0.02); assert.ok(Math.max(...s.map(Math.abs)) < 4); }
});
test('a brush that is dragged leaves no gaps', () => { const l = along([0, 0], [1, 0], 0.1); assert.equal(l.length, 24); assert.deepEqual(l[0], [0.04, 0]); assert.deepEqual(along([0, 0], [0.01, 0], 0.1), []); });
test('a drawing is kept in its picture', () => {
  const d: Drawing = { ...blank(true), brushes: [[9, 9], [1, 0, 0, 1, -1, 0]], strokes: [{ k: 'grass', r: 0.1, b: 1, at: [0.5, 0.5] }, { k: 'erase', r: 0.05, at: [0.6, 0.5] }] }, png = kept(PNG, d);
  assert.deepEqual(drawn(png), tidy(d)); assert.deepEqual(tidy(d).brushes, [[1, 0, 0, 1, -1, 0]]); assert.equal(drawn(PNG), undefined); assert.equal(drawn(new Uint8Array(3)), undefined); assert.deepEqual(png.slice(-12), PNG.slice(-12));
});
test('continents to start from are maps like any other, with sea left between them', () => {
  for (const wide of [true, false]) for (let i = 1; i <= 25; i++) {
    const d = continents(wide, seeded(i * 77)); assert.equal(JSON.stringify(drawn(kept(PNG, d))), JSON.stringify(tidy(d))); assert.ok(d.strokes.length < 500); assert.ok(d.strokes.every(s => ['grass', 'trees', 'mountains'].includes(s.k)));
    let land = 0, all = 0; for (let y = 0.0125; y < 1; y += 0.025) for (let x = 0.0125; x < (wide ? 2 : 1); x += 0.025) { all++; if (d.strokes.some(s => { let a = Math.abs(s.at[0]! - x); if (wide) a = Math.min(a, 2 - a); return Math.hypot(a, s.at[1]! - y) < s.r; })) land++; }
    assert.ok(land / all > 0.08 && land / all < 0.65, `${wide} ${i}: ${(land / all).toFixed(2)}`);
  }
  assert.notDeepEqual(continents(true, seeded(5)).strokes, continents(true, seeded(6)).strokes);
});
test('forests and mountains of older drawings are grass with stamps on it, and what is stamped goes down last', () => {
  const old = { v: 1, wide: false, brushes: [[1, 0, 0, 1, -1, 0]], strokes: [{ k: 'forest', r: 0.1, b: 0, at: [0.5, 0.5] }, { k: 'mountain', r: 0.05, b: 0, at: [0.4, 0.5] }] } as unknown as Drawing;
  assert.deepEqual(drawn(kept(PNG, old))!.strokes.map(s => [s.k, s.r]), [['grass', 0.1], ['trees', 0.1], ['grass', 0.05], ['mountains', 0.05]]); assert.ok(drawn(kept(PNG, old))!.strokes[1]!.n!.length > 20); assert.deepEqual(drawn(kept(PNG, old)), drawn(kept(PNG, old)));
  const l = continents(true, seeded(9)).strokes.map(s => isStamp(s.k)); assert.ok(l.includes(true) && l.lastIndexOf(false) < l.indexOf(true));
});
test('a stamp goes down in the circle, never on top of another, and a bigger brush stamps more often', () => {
  const s = new Spots('trees', true), random = seeded(4), l: number[][] = []; for (let i = 0; i < 400; i++) { const p = within(0.5, 0.5, 0.05, s, x => x < 0.52, random); if (p) l.push(p); }
  assert.ok(l.length > 40 && l.length < 300, String(l.length)); assert.ok(l.every(p => Math.hypot(p[0]! - 0.5, p[1]! - 0.5) <= 0.0501 && p[0]! < 0.52)); assert.equal(new Set(l.map(String)).size, l.length); assert.ok(step('trees', 0.17) < step('trees', 0.03));
  assert.ok(under(undefined, 0.5, 0.5) && !under(undefined, 0.9, 0.9)); const box = [-1, -1, 1, -1, 1, 1, -1, 1]; assert.ok(under(box, 0.9, 0.9) && !under(box, 1.1, 0));
});
