// The card with the world's calendars: what each is called, its months, how its dates are written, and when it takes over from the one before.
import { App, ButtonComponent, setIcon } from 'obsidian';
import { Card } from './forms';
import type { State } from './world';
import { NOTE, Parts, STYLES, WorldDate, plainCalendars, written, wrongCalendars } from './world/calendar';
import { Edited, bare, edited, stranded } from './world/days';

export class CalendarCard extends Card {
  private list = edited(); private at = this.list.length - 1; private was = JSON.stringify(bare(this.list)); private rest!: HTMLElement;
  constructor(app: App, private state: State, private keep: (l: Edited[]) => Promise<void>) { super(app, 'Calendar settings', 'Save'); }
  protected fill(): void { this.rest = this.body.createDiv(); this.show(); }
  private get now(): Edited { return this.list[this.at]!; }
  private show(): void {
    const g = this.rest, d = this.now, many = this.list.length > 1; g.empty();
    if (many) { const all = g.createDiv({ cls: 'wb-switch' }); this.list.forEach((c, i) => { const b = all.createEl('button', { text: c.name || 'New calendar', cls: i === this.at ? 'is-on' : '', attr: { 'aria-pressed': String(i === this.at) } }); b.onclick = () => { this.at = i; this.show(); }; }); }
    const sides = g.createDiv({ cls: 'wb-sides' }), left = sides.createDiv(), right = sides.createDiv();
    const words = (at: HTMLElement, label: string, value: string, set: (v: string) => void, cls = 'wb-wide') => { const i = at.createEl('input', { type: 'text', cls, value, attr: { 'aria-label': label } }); i.oninput = () => { set(i.value); told(); this.changed(); }; return i; };
    let told = () => {};

    left.createEl('h4', { text: 'Name' }); words(left, 'Name of the calendar', d.name, v => { d.name = v; const c = v.trim() || 'New calendar'; g.querySelector('.wb-switch .is-on')?.setText(c); g.querySelector('.wb-gone')?.setText(`Take out ${c}`); });
    left.createEl('h4', { text: 'What a year is called' }); words(left, 'What a year is called', d.year, v => { d.year = v; }); left.createDiv({ cls: 'wb-soft wb-small', text: 'Year, cycle, winter or anything else.' });
    left.createEl('h4', { text: 'How its dates are written' }); const style = left.createEl('select', { cls: 'dropdown wb-wide', attr: { 'aria-label': 'How its dates are written' } }); style.onchange = () => { d.date = style.value as Edited['date']; this.changed(); };

    // Where one calendar hands over to the next.
    if (this.at && d.starts) {
      const b = this.list[this.at - 1]!, row = (name: string, c: Edited, p: Parts) => {
        left.createDiv({ cls: 'wb-soft', text: name }); const r = left.createDiv({ cls: 'wb-across wb-date' }), num = (label: string, k: 0 | 2) => { const i = r.createEl('input', { type: 'number', value: String(p[k]), attr: { min: 1, 'aria-label': label } }); i.oninput = () => { p[k] = i.valueAsNumber; this.changed(); }; };
        num('Day', 2); const m = r.createEl('select', { cls: 'dropdown', attr: { 'aria-label': 'Month' } }); c.months.forEach((x, i) => m.createEl('option', { value: String(i + 1), text: x.name })); m.value = String(p[1]); m.onchange = () => { p[1] = +m.value; this.changed(); }; num(c.year || 'Year', 0);
      };
      left.createEl('h4', { text: `When it takes over from ${b.name || 'the one before'}` }); row(`On this day of the ${b.name || 'earlier'} calendar:`, b, d.starts.on); row('Which it calls:', d, d.starts.as);
    }

    right.createEl('h4', { text: 'Months, and the days in each' }); const rows = right.createDiv({ cls: 'wb-months' }), total = right.createDiv({ cls: 'wb-across' });
    d.months.forEach((m, k) => {
      const r = rows.createDiv({ cls: 'wb-across' }); words(r, `Name of month ${k + 1}`, m.name, v => { m.name = v; });
      const n = r.createEl('input', { type: 'number', value: String(m.days), attr: { min: 1, max: 1000, 'aria-label': `Days in month ${k + 1}` } }); n.oninput = () => { m.days = n.valueAsNumber; told(); this.changed(); };
      const x = r.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': `Take out ${m.name || 'this month'}` } }); setIcon(x, 'x'); x.onclick = () => { d.months.splice(k, 1); this.show(); }; x.disabled = d.months.length < 2;
    });
    new ButtonComponent(total).setButtonText('Add a month').onClick(() => { d.months.push({ name: '', days: d.months.at(-1)?.days ?? 30 }); this.show(); rows.querySelector<HTMLInputElement>('.wb-across:last-child input')?.focus(); });
    const sum = total.createSpan({ cls: 'wb-soft wb-end' });
    told = () => {
      const n = d.months.reduce((a, m) => a + (m.days || 0), 0); sum.setText(`${n.toLocaleString('en')} days in all`);
      style.empty(); const k = Math.min(3, d.months.length), day = Math.min(14, d.months[k - 1]?.days || 1); for (const s of STYLES) style.createEl('option', { value: s, text: written({ ...d, date: s }, [312, k, day]) }); style.value = d.date;
    }; told();

    const foot = g.createDiv({ cls: 'wb-across wb-more' }), button = (t: string, does: () => void) => new ButtonComponent(foot).setButtonText(t).onClick(() => { does(); this.show(); }).buttonEl;
    button('Add an earlier calendar', () => this.add(0)); button('Add a later calendar', () => this.add(this.list.length));
    if (many) button(`Take out ${d.name || 'this one'}`, () => { this.list.splice(this.at, 1); if (this.list[0]) delete this.list[0].starts; const next = this.list[this.at]; if (next?.starts) { const b = this.list[this.at - 1]!; next.starts.on = [next.starts.on[0] || 1, 1, 1]; if (!b.months.length) next.starts.on = [1, 1, 1]; } this.at = Math.min(this.at, this.list.length - 1); }).addClass('wb-gone');
    g.createDiv({ cls: 'wb-soft wb-small', text: many ? 'Each calendar hands over to the next on the day you give.' : 'Most worlds need only one. With more, each hands over to the next on a day you give.' });
    this.changed();
  }
  /** Another calendar, before all the others or after them. */
  private add(i: number): void {
    const c: Edited = plainCalendars()[0]!, had = new Set(this.list.map(x => x.name.toLowerCase())); let n = 2; c.name = 'New calendar'; while (had.has(c.name.toLowerCase())) c.name = `New calendar ${n++}`;
    // The notes of its days need names of their own.
    c.note = this.list.some(x => x.note === NOTE) ? `${NOTE} ${c.name}` : NOTE;
    if (i) { const b = this.list.at(-1)!, end = this.end(b); c.starts = { on: end, as: [1, 1, 1] }; } else { const next = this.list[0]!; next.starts = { on: [1001, 1, 1], as: [1, 1, 1] }; }
    this.list.splice(i, 0, c); this.at = i;
  }
  /** The first day of the year after the last one with a note, in what is now the last calendar. */
  private end(b: Edited): Parts { const n = Math.max(0, ...[...this.state.index.days.values()].filter(d => d.cal === b.was).map(d => WorldDate.within(d.cal, d.n).year)); return [Math.max(n + 1, (b.starts?.as[0] ?? 0) + 1), 1, 1]; }
  protected check() {
    if (!this.list.length) return { can: false }; const now = bare(this.list), why = wrongCalendars(now) ?? stranded(this.list, this.state.index);
    // The first save also writes down the calendars a vault has had without saying so.
    return { can: !why && JSON.stringify(now) !== this.was, why };
  }
  protected save(): Promise<void> { for (const c of this.list) if (c.was == null && c.note.startsWith(NOTE + ' ')) c.note = `${NOTE} ${c.name.trim().replace(/[\\/:*?"<>|#^[\]{}]/g, '')}`; return this.keep(this.list); }
}
