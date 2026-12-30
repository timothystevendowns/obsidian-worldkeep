import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHOPS } from '../src/world/tables';
import * as T from '../src/world/trade';

test('prices are read with thousands set apart by a comma or a space', () => assert.deepEqual(['1 050 gp', '1\u00a0049 gp 5 sp', '3 gp 5 sp', '43,000 gp', '12 cp'].map(T.priceOf), [1050, 1049.5, 3.5, 43000, 0.12]));
test('every kind of place can be rolled, written and read again', () => {
  const kinds = [...SHOPS.map(s => ['shop', s.label]), ['tavern', 'Tavern'], ['tavern', 'Inn'], ...T.FARM_STYLES.map(s => ['farm', s]), ...T.TEMPLE_SIZES.map(s => ['temple', s])] as [T.Trade, string][];
  for (const town of T.TOWNS) for (const [trade, style] of kinds) for (let i = 0; i < 5; i++) {
    const m = { ...T.blank(trade, town), style, name: '' }; if (trade === 'temple') m.size = style; m.tech = 'Renaissance'; T.rollAll(m, T.COUNTS); const what = `${style} in a ${town}`;
    assert.ok(m.name && !/undefined|\{/.test(Object.values(m).filter(v => typeof v === 'string').join()), what); assert.ok((m.stock.length || trade === 'shop' && !T.fitting(m).goods.length) && [...m.stock, ...m.magic, ...m.rooms].every(r => r.price > 0 && r.number >= 0), what);
    const text = T.written(m, 'Darth', '2026-01-01'), back = T.read(m.name, text, trade); assert.deepEqual(T.sections(back), T.sections(m), what); assert.equal(T.written(back, 'Darth', '2026-01-02', text), text, what);
    const r = m.stock[0]; if (!r) continue; const s = T.swap('stock', r, m); assert.ok(!s || !m.stock.some(x => x.name === s.name), what);
  }
});
