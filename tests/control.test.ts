import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// The world and the calendars are pages of their own, so each has the play control in it.
test('the play control is word for word the same on the world and the calendars', () => {
  const part = (f: string) => { const t = readFileSync(new URL(`../src/shared/${f}`, import.meta.url), 'utf8'), a = t.indexOf('// The play control.'), b = t.indexOf('// The end of the play control.'); assert.ok(a > 0 && b > a); return t.slice(a, b); };
  assert.equal(part('globe.js'), part('timeline.js'));
});
