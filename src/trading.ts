// The controls of a shop, tavern, farm or temple: what is chosen before rolling, the dice, and all that was rolled. They are on the page of one, and on the card that makes one.
import { ButtonComponent } from 'obsidian';
import { pick } from './forms';
import { copy, said } from './panes';
import { Index, last } from './world/index';
import { SHOPS } from './world/tables';
import { religions } from './world/towns';
import * as T from './world/trade';
import type { Counts, Made, Part, Person, Row } from './world/trade';

const many = (n: number, one: string, more = one + 's'): string => `${said(n)} ${n === 1 ? one : more}`;
export const rolled = (m: Made): boolean => !!m.lead || m.stock.length > 0;
/** How much there is of each thing, or how much there would usually be. */
export function counted(m: Made): Counts { const c = { ...T.COUNTS, magic: m.magic.length || T.magicCount(m) }; if (m.trade === 'shop') c.stock = m.stock.length || c.stock; else if (m.trade !== 'tavern') c.rows = m.stock.length || c.rows; c.patrons = m.patrons.length || c.patrons; c.troubles = m.troubles.length || c.troubles; return c; }
/** What it works on. `fresh` is a new one, `place` what it is in, and `edit` changes it; `redraw` is false while typing, so the text box keeps its place. */
export interface TradeHost { readonly index: Index; readonly now: Made; readonly fresh: boolean; readonly place?: string; readonly many: Counts; edit(change: (m: Made) => void, redraw: boolean): void }
export class TradeEditor {
  constructor(private host: TradeHost) {}
  private edit(change: (m: Made) => void, redraw = true): void { this.host.edit(change, redraw); }
  draw(g: HTMLElement): void {
    const { fresh, place } = this.host, m = this.host.now, l = T.LABELS[m.trade], show = !fresh || rolled(m), grow = (to: HTMLElement, v: string, hint: string, set: (m: Made, v: string) => void, cls = '') => { const t = to.createEl('textarea', { cls: 'wb-grow ' + cls, placeholder: hint, attr: { 'aria-label': hint, rows: 1 } }); t.value = v; t.oninput = () => this.edit(m => set(m, t.value), false); return t; };
    if (!fresh) { const title = g.createEl('input', { type: 'text', cls: 'wb-title', value: m.name, placeholder: 'Name', attr: { 'aria-label': 'Name' } }); title.oninput = () => this.edit(m => { m.name = title.value; }, false); }
    const line = g.createDiv({ cls: 'wb-across' }), what = T.what(m); line.createSpan({ cls: 'wb-soft', text: what[0]!.toUpperCase() + what.slice(1) + (m.religion ? ` of ${m.religion}` : '') + (place ? `, ${place}` : '') });
    if (m.intro) g.createEl('p', { cls: 'wb-soft', text: m.intro.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, (_, n: string) => last(n)) });
    this.settings(g, m); if (!show) return;
    const head = (name: string, part?: Part) => { const h = g.createDiv({ cls: 'wb-across' }); h.createEl('h3', { text: name }); if (part) this.dice(h, 'Roll again', m => T.roll(part, m, this.host.many)); return g.createDiv({ cls: 'wb-panel' }); };
    grow(head('Flavour', 'blurb'), m.blurb, 'What the players see, to read aloud', (m, v) => { m.blurb = v; }, 'wb-aloud');
    { const p = head(l.lead, 'lead'), i = p.createEl('input', { type: 'text', cls: 'wb-half', value: m.lead, placeholder: 'Name', attr: { 'aria-label': `${l.lead}’s name` } }); i.oninput = () => this.edit(m => { m.lead = i.value; }, false); grow(p, m.about, 'What they are like', (m, v) => { m.about = v; }); }
    this.sold(g, m); const people = (name: string, key: 'people' | 'patrons') => {
      const p = head(name, key), list = m[key]; if (!list.length) p.createDiv({ cls: 'wb-soft', text: 'Nobody yet.' });
      list.forEach((x, i) => { const r = p.createDiv({ cls: 'wb-part-row' }), d = r.createDiv(), top = d.createDiv({ cls: 'wb-across' }), field = (k: keyof Person, hint: string) => { const t = top.createEl('input', { type: 'text', value: x[k], placeholder: hint, attr: { 'aria-label': hint } }); t.oninput = () => this.edit(m => { m[key][i]![k] = t.value; }, false); }; field('name', 'Name'); if (key === 'people') field('role', 'What they do'); grow(d, x.about, 'What they are like', (m, v) => { m[key][i]!.about = v; }); this.cross(r, x.name, m => { m[key].splice(i, 1); }); });
      new ButtonComponent(p).setButtonText('Add').setTooltip(`Add to ${name}`).onClick(() => this.edit(m => { const more = copy(m); more[key] = []; T.roll(key, more, { ...this.host.many, patrons: 1 }); const left = more[key].filter(x => !m[key].some(y => y.role && y.role === x.role)); const one = left[0] ?? more[key][0]; if (one) m[key].push(one); }));
    }, lines = (name: string, key: 'features' | 'troubles') => {
      const p = head(name, key); m[key].forEach((x, i) => { const r = p.createDiv({ cls: 'wb-part-row' }); grow(r.createDiv(), x, name, (m, v) => { m[key][i] = v; }); this.cross(r, 'this', m => { m[key].splice(i, 1); }); });
      new ButtonComponent(p).setButtonText('Add').setTooltip(`Add to ${name}`).onClick(() => { this.edit(m => { m[key].push(''); }); [...document.querySelectorAll<HTMLElement>(`textarea[aria-label="${name}"]`)].pop()?.focus(); });
    };
    if (l.people) people(l.people, 'people'); if (m.trade === 'tavern') { grow(head('Tonight', 'tonight'), m.tonight, 'What is on tonight', (m, v) => { m.tonight = v; }); people('Patrons', 'patrons'); } if (l.features) lines(l.features, 'features'); if (l.troubles) lines(l.troubles, 'troubles');
  }
  private dice(at: HTMLElement, label: string, f: (m: Made) => void): void { new ButtonComponent(at).setIcon('dices').setTooltip(label).onClick(() => this.edit(f)); }
  private cross(at: HTMLElement, name: string, f: (m: Made) => void): void { new ButtonComponent(at).setIcon('x').setTooltip(`Remove ${name || 'this'}`).setClass('clickable-icon').onClick(() => this.edit(f)); }

  /** What is chosen before rolling, and the dice. */
  private settings(g: HTMLElement, m: Made): void {
    const { fresh } = this.host, c = this.host.many, box = g.createDiv({ cls: 'wb-panel wb-settings' }), row = () => box.createDiv({ cls: 'wb-across' }), a = row(), set = (to: HTMLElement, label: string, options: string[], v: string, f: (m: Made, v: string) => void) => pick(to, label, [...new Set([...options, v])].map(o => [o, o]), v, v => this.edit(m => f(m, v)));
    const number = (to: HTMLElement, label: string, k: keyof Counts, low: number, high: number) => { const i = to.createEl('label', { cls: 'wb-pick', text: label }).createEl('input', { type: 'number', value: String(c[k]), attr: { min: low, max: high } }); i.onchange = () => { c[k] = Math.min(high, Math.max(low, Math.trunc(+i.value) || 0)); i.value = String(c[k]); }; };
    if (m.trade === 'shop') {
      set(a, 'Sells', SHOPS.map(s => s.label), m.style, (m, v) => { m.style = v; c.magic = T.magicCount(m); const low = T.shopKind(v).tech; if (T.TECH.indexOf(m.tech) < low) m.tech = T.TECH[low]!; }); set(a, 'Settlement', T.TOWNS, m.town, (m, v) => { m.town = v; });
      const b = row(); set(b, 'Tech', T.TECH, m.tech, (m, v) => { m.tech = v; }); set(b, 'Prices', T.PRICES, m.prices, (m, v) => { m.prices = v; }); set(b, 'Magic', T.MAGIC, m.magical, (m, v) => { m.magical = v; c.magic = T.magicCount(m); });
      const n = row(); number(n, 'Different items', 'stock', 1, 40); if (m.magical !== 'None') number(n, 'Magic items', 'magic', 0, 15);
      const f = T.fitting(m); box.createDiv({ cls: 'wb-soft wb-small', text: `${T.TECH_HINTS[T.TECH.indexOf(m.tech)]}. ${many(f.goods.length, 'everyday item')} and ${many(f.magic.length, 'magic item')} fit this shop.` });
    } else if (m.trade === 'tavern') {
      set(a, 'Kind', ['Tavern', 'Inn'], m.style, (m, v) => { m.style = v; }); set(a, 'Quality', T.QUALITY, m.quality, (m, v) => { m.quality = v; }); set(a, 'Settlement', T.TOWNS, m.town, (m, v) => { m.town = v; }); const n = row(); number(n, 'Dishes', 'foods', 0, 9); number(n, 'Drinks', 'drinks', 0, 13); number(n, 'Patrons', 'patrons', 0, 8); number(n, 'Rumours', 'troubles', 0, 8);
      box.createDiv({ cls: 'wb-soft wb-small', text: `A meal costs about ${T.money(T.MEAL[T.QUALITY.indexOf(m.quality)]!)}. Only an inn has rooms.` });
    } else {
      if (m.trade === 'farm') { set(a, 'Raises', T.FARM_STYLES, m.style, (m, v) => { m.style = v; }); set(a, 'Size', T.FARM_SIZES, m.size, (m, v) => { m.size = v; }); }
      else {
        const s = a.createEl('label', { cls: 'wb-pick', text: 'Religion' }).createEl('select', { cls: 'dropdown' }), all = religions(this.host.index); s.createEl('option', { text: 'None chosen', value: '' }); let group: HTMLElement | undefined, name = ''; for (const r of all) { if (r.group !== name) { name = r.group; group = s.createEl('optgroup', { attr: { label: name } }); } group!.createEl('option', { text: r.name, value: r.name }); } if (m.religion && !all.some(r => r.name === m.religion)) s.createEl('option', { text: m.religion, value: m.religion }); s.value = m.religion; s.onchange = () => this.edit(m => { m.religion = s.value; });
        set(a, 'Size', T.TEMPLE_SIZES, m.style, (m, v) => { m.style = m.size = v; });
      }
      set(a, 'Settlement', T.TOWNS, m.town, (m, v) => { m.town = v; }); const n = row(); number(n, m.trade === 'farm' ? 'Things for sale' : 'Services', 'rows', 1, 12); number(n, 'Troubles', 'troubles', 0, 6);
      const i = T.TEMPLE_SIZES.indexOf(m.style); if (m.trade === 'temple' && i >= 0) box.createDiv({ cls: 'wb-soft wb-small', text: `${T.TEMPLE_HINTS[i]}. Casts spells for hire up to level ${T.SPELLS[i]}.` });
    }
    const b = row(), go = (label: string, f: (m: Made) => void, main = false) => { const x = new ButtonComponent(b).setButtonText(label).onClick(() => this.edit(f)); if (main) x.setCta(); }, goods = { shop: 'Roll new stock', tavern: 'Roll a new menu', farm: 'Roll new things for sale', temple: 'Roll new services' }[m.trade];
    if (fresh) { go(rolled(m) ? 'Roll it all again' : 'Roll it', m => { const own = !!m.name && m.name !== this.rolledName; T.rollAll(m, c, !own); if (!own) this.rolledName = m.name; }, true); if (rolled(m)) go('Another name', m => { m.name = this.rolledName = T.rollName(m); }); }
    if (rolled(m) || !fresh) go(goods, m => T.rollGoods(m, c), !fresh); if (!fresh) go('Roll everything but the name', m => T.rollAll(m, c, false));
  }
  /** The name the dice gave a new place, which they may change again. One that was typed is kept. */
  private rolledName = '';

  /** The tables of what is sold. */
  private sold(g: HTMLElement, m: Made): void {
    const l = T.LABELS[m.trade], table = (name: string, key: 'stock' | 'magic' | 'rooms', heads: string[], line: (r: Row, tr: HTMLElement, i: number) => void, add: [string, (m: Made) => Row | undefined][], swaps: boolean) => {
      const h = g.createDiv({ cls: 'wb-across' }); h.createEl('h3', { text: name }); const p = g.createDiv({ cls: 'wb-panel' }), list = m[key]; if (key === 'stock' && m.trade !== 'tavern' && m.trade !== 'shop') this.dice(h, 'Roll again', m => T.rollGoods(m, this.host.many));
      if (!list.length) p.createDiv({ cls: 'wb-soft', text: 'Nothing yet.' }); else {
        const t = p.createEl('table', { cls: 'wb-awards wb-sold' }), hr = t.createEl('thead').createEl('tr'), b = t.createEl('tbody'); for (const x of [...heads, '']) hr.createEl('th', { text: x });
        list.forEach((r, i) => { const tr = b.createEl('tr'); line(r, tr, i); const end = tr.createEl('td').createDiv({ cls: 'wb-row-end' }); if (swaps) new ButtonComponent(end).setIcon('dices').setTooltip(`Swap ${r.name} for something else`).setClass('clickable-icon').onClick(() => this.edit(m => { const n = T.swap(key as 'stock' | 'magic', r, m); if (n) m[key][i] = n; })); this.cross(end, r.name, m => { m[key].splice(i, 1); }); });
      }
      const foot = add.length ? p.createDiv({ cls: 'wb-across' }) : undefined; for (const [label, f] of add) new ButtonComponent(foot!).setButtonText(label).onClick(() => this.edit(m => { const r = f(m); if (r) m[key].push(r); }));
    };
    const cells = (tr: HTMLElement, r: Row, ...more: string[]) => { tr.createEl('td').createEl('b', { text: r.name }); for (const x of more) tr.createEl('td', { cls: 'wb-soft', text: x }); tr.createEl('td', { cls: 'wb-price', text: T.money(r.price) }); }, note = (tr: HTMLElement, r: Row) => { const d = tr.createEl('td', { cls: 'wb-soft' }).createDiv({ cls: 'wb-brief', text: r.note }); if (r.note.length > 150) { d.setAttr('title', 'Click to see all of it'); d.onclick = () => d.toggleClass('is-open', !d.hasClass('is-open')); } };
    if (m.trade === 'shop') {
      table('Stock', 'stock', ['Item', 'Number', 'Price', 'Notes'], (r, tr) => { cells(tr, r, String(r.number)); note(tr, r); }, [['Add an item', m => T.wares(m, 1, m.stock)[0]]], true); table('Magic items', 'magic', ['Item', 'Rarity', 'Price', 'Notes'], (r, tr) => { cells(tr, r, r.sort); note(tr, r); }, [['Add a magic item', m => T.treasures(m, 1, m.magic)[0]]], true); return;
    }
    if (m.trade === 'tavern') {
      const more = (sort: string) => (m: Made) => T.swap('stock', { name: '', sort, number: 1, price: 0, note: '' }, m); table('Menu', 'stock', ['Item', 'Type', 'Price', 'Notes'], (r, tr) => { cells(tr, r, r.sort); note(tr, r); }, [['Add a dish', more('Food')], ['Add a drink', more('Drink')]], true);
      if (m.style === 'Inn' || m.rooms.length) table('Rooms', 'rooms', ['Room', 'Per night', 'Free tonight'], (r, tr, i) => { cells(tr, r); const n = tr.createEl('td').createEl('input', { type: 'number', value: String(r.number), attr: { min: 0, max: 20, 'aria-label': `Free: ${r.name}` } }); n.oninput = () => this.edit(m => { m.rooms[i]!.number = Math.max(0, Math.trunc(+n.value) || 0); }, false); }, [], false); return;
    }
    table(l.stock, 'stock', [l.item, l.price, 'Notes'], (r, tr) => { cells(tr, r); note(tr, r); }, [], false);
  }
}
