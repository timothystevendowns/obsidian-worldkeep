// Parts that the tabs for characters, items and lore share.
import { App, Component, MarkdownRenderer, setIcon } from 'obsidian';
import { offers } from './forms';
import { WorldDate } from './world/calendar';
import { label, words } from './world/characters';
import { Choice } from './world/entry';
import type { State } from './world';

const plainText = (html: string): string => new DOMParser().parseFromString(html.replace(/<(br|\/p|\/li|\/div)[^>]*>/g, ' '), 'text/html').body.textContent!.replace(/\s+/g, ' ').trim();
type Days = NonNullable<State['line']>['page']['days'];
/** The days that tell of something. They are only filled in once they are looked at. */
export function dayList(g: HTMLElement, days: Days, name: string, go: (day: number) => void): void {
  if (!days.length) return; const d = g.createEl('details', { cls: 'wb-told' }); d.createEl('summary', { text: `${days.length} ${days.length === 1 ? 'day tells' : 'days tell'} of ${name}` });
  d.addEventListener('toggle', () => { if (d.querySelector('table')) return; const t = d.createEl('table', { cls: 'wb-awards' }).createEl('tbody'); for (const x of days) { const r = t.createEl('tr'), a = r.createEl('td').createEl('a', { text: WorldDate.of(x.s).title }); a.onclick = () => go(x.s); r.createEl('td', { text: x.v.length ? x.v.join('. ') : plainText(x.html).slice(0, 160) }); } });
}
/** A note's text as Obsidian shows it, with links that work. */
export function story(app: App, g: HTMLElement, text: string, path: string, on: Component): void {
  const w = g.createDiv({ cls: 'wb-words' }); void MarkdownRenderer.render(app, text, w, path + '.md', on).then(() => w.querySelectorAll<HTMLElement>('a.internal-link').forEach(a => { a.onclick = e => { e.preventDefault(); void app.workspace.openLinkText(a.dataset.href ?? '', path, e.metaKey || e.ctrlKey ? 'tab' : false); }; }));
}
/** Links and words, each on a chip that is pressed to take it off. `other` says what words that aren't a note are, or is null if there can't be any. */
export function chipField(at: HTMLElement, name: string, hint: string, values: string[], changed: () => void, find?: (q: string) => Choice[], other: string | null = 'Just the words'): void {
  const side = at.createDiv(); side.createEl('h4', { text: name }); chipBox(side, name, hint, values, changed, find, other);
}
/** The same, for where its name is written already. */
export function chipBox(side: HTMLElement, name: string, hint: string, values: string[], changed: () => void, find?: (q: string) => Choice[], other: string | null = 'Just the words'): void {
  const chips = side.createDiv({ cls: 'wb-chips' }), hold = side.createDiv({ cls: 'wb-box' }), typed = hold.createEl('input', { type: 'text', cls: 'wb-wide', placeholder: hint, attr: { 'aria-label': name } });
  const put = () => { chips.empty(); values.forEach((v, i) => { const b = chips.createEl('button', { text: label(v), attr: { 'aria-label': `Remove ${label(v)}` } }); setIcon(b.createSpan(), 'x'); b.onclick = () => { values.splice(i, 1); put(); changed(); }; }); };
  offers(typed, () => { const q = typed.value.trim(); if (!q) return []; const l = (find?.(q) ?? []).filter(c => !values.some(v => label(v) === c.name)); return other == null || l.some(c => c.name.toLowerCase() === q.toLowerCase()) || values.some(v => label(v).toLowerCase() === q.toLowerCase()) ? l : [...l, { name: q, detail: find ? other ?? '' : '', link: find ? words(q.replace(/[[\]|]/g, '')) : q, key: '' }]; }, c => { values.push(c.link); typed.value = ''; put(); changed(); }); put();
}
