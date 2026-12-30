// What a card can hold besides its basics. Only what is filled in shows, and one button offers all the rest.
import { setIcon } from 'obsidian';

export interface Tile { name: string; icon: string; /** Whether the card has it already. */ on: boolean; add(): void }
export interface Tiles { name: string; all: Tile[] }
/** The button, and the tiles it opens. They stay there until one is done, so more than one can be added. `done` is told once they close. Gives a way to show them again. */
export function adder(at: HTMLElement, name: string, groups: () => Tiles[], done?: () => void): () => void {
  const box = at.createDiv({ cls: 'wb-adder' }); let open = false;
  const show = () => {
    box.empty(); const all = groups().filter(g => g.all.length); box.toggle(all.length > 0); if (!all.length) return;
    if (!open) { const b = box.createEl('button', { cls: 'wb-add', attr: { 'aria-expanded': 'false' } }); setIcon(b.createSpan(), 'plus'); b.createSpan({ text: name }); b.onclick = () => { open = true; show(); box.scrollIntoView({ block: 'nearest' }); box.querySelector<HTMLElement>('.wb-add-tile:not(.is-on)')?.focus({ preventScroll: true }); }; return; }
    const g = box.createDiv({ cls: 'wb-add-panel', attr: { role: 'group', 'aria-label': name } });
    for (const { name, all: l } of all) {
      g.createDiv({ cls: 'wb-add-group', text: name }); const row = g.createDiv({ cls: 'wb-add-tiles' });
      for (const t of l) { const b = row.createEl('button', { cls: 'wb-add-tile' + (t.on ? ' is-on' : ''), attr: { 'data-tile': t.name, 'aria-disabled': String(t.on) } }); setIcon(b.createSpan(), t.on ? 'check' : t.icon); b.createSpan({ text: t.name }); if (!t.on) b.onclick = () => { still(box, () => { t.add(); show(); }); [...box.querySelectorAll<HTMLElement>('.wb-add-tile')].find(x => x.dataset.tile === t.name)?.focus({ preventScroll: true }); }; }
    }
    const end = g.createDiv({ cls: 'wb-add-foot' }).createEl('button', { text: 'Done' }); end.onclick = () => { open = false; show(); done?.(); };
  };
  show(); return show;
}
/** Does something that changes what is above, and keeps this where it is on the screen. */
function still(of: HTMLElement, change: () => void): void { const list = of.closest<HTMLElement>('.wb-list'), was = of.getBoundingClientRect().top; change(); if (list) list.scrollTop += of.getBoundingClientRect().top - was; }

export interface Detail {
  name: string; icon: string;
  /** Whether there is something in it. */
  has(): boolean;
  draw(at: HTMLElement): void;
  /** Empties it, as it is taken off. */
  clear(): void;
  /** What it begins with once it is added. */
  start?(): void;
  /** Whether it can be there at all, for what the card is about now. */
  when?(): boolean;
  /** It takes the whole width, with its name above it. */
  wide?: boolean;
  /** It is always there, and can't be taken off. */
  fixed?: boolean;
}
export interface Group { name: string; all: Detail[] }
/** The details of a card: a row for each that is there, and the button that adds the others. */
export class Details {
  private on = new Set<Detail>(); private rows = new Map<Detail, HTMLElement>(); private list: HTMLElement; private again: () => void; private first?: Detail;
  constructor(at: HTMLElement, private groups: Group[], private changed: () => void) {
    this.list = at.createDiv({ cls: 'wb-details' });
    this.again = adder(at, 'Add details', () => this.groups.map(g => ({ name: g.name, all: g.all.filter(d => !d.fixed && this.can(d)).map(d => ({ name: d.name, icon: d.icon, on: this.on.has(d), add: () => this.add(d) })) })), () => { const f = this.first; this.first = undefined; const to = f && this.rows.get(f); if (to) { to.scrollIntoView({ block: 'nearest' }); to.querySelector<HTMLElement>('.wb-detail-is :is(input, select, textarea, button)')?.focus({ preventScroll: true }); } });
    this.sync();
  }
  private can(d: Detail): boolean { return d.when?.() ?? true; }
  private add(d: Detail): void { this.first ??= d; d.start?.(); this.on.add(d); this.put(); this.changed(); }
  /** Takes in what was changed elsewhere on the card. `redo` names what has to be drawn again. */
  sync(...redo: string[]): void { for (const g of this.groups) for (const d of g.all) { if (d.fixed || d.has()) this.on.add(d); if (redo.includes(d.name)) this.drop(d); } this.put(); this.again(); }
  /** The row of a detail, if it is there. */
  row(name: string): HTMLElement | undefined { return [...this.rows].find(([d]) => d.name === name)?.[1]; }
  private drop(d: Detail): void { this.rows.get(d)?.remove(); this.rows.delete(d); }
  private put(): void {
    let last: HTMLElement | undefined;
    for (const d of this.groups.flatMap(g => g.all)) {
      if (!this.on.has(d) || !this.can(d)) { this.drop(d); continue; } let r = this.rows.get(d);
      if (!r) {
        r = createDiv({ cls: 'wb-detail' + (d.wide ? ' is-wide' : ''), attr: { 'data-detail': d.name } }); this.rows.set(d, r); const n = r.createDiv({ cls: 'wb-detail-name' }); setIcon(n.createSpan(), d.icon); n.createSpan({ text: d.name });
        if (last) last.after(r); else this.list.prepend(r); d.draw(r.createDiv({ cls: 'wb-detail-is' }));
        if (!d.fixed) { const x = r.createEl('button', { cls: 'clickable-icon wb-detail-off', attr: { 'aria-label': `Take off ${d.name.toLowerCase()}` } }); setIcon(x, 'x'); x.onclick = () => { d.clear(); this.on.delete(d); this.drop(d); this.again(); this.changed(); }; }
      }
      last = r;
    }
  }
}
