// The search box and the filters at the top of a list.
import { setIcon } from 'obsidian';
import { natural } from './world/note';

/** One thing a list can be filtered by. `of` says what goes for something in it, and `more` are choices of another sort, each with its own test. */
export interface Facet<T> { key: string; name: string; of(x: T): readonly string[]; more?: [string, string, (x: T) => boolean][] }
export class Sieve<T> {
  q = ''; private by: Record<string, string> = {}; private lit: HTMLElement; private panel: HTMLElement; private typed: HTMLInputElement; private facets: Facet<T>[] = [];
  /** `extra` is put below the filters, such as a span of years. */
  constructor(at: HTMLElement, private again: () => void, extra?: (at: HTMLElement) => void) {
    const t = at.createDiv({ cls: 'wb-side-top wb-sieve' }), row = t.createDiv({ cls: 'wb-find' });
    this.typed = row.createEl('input', { type: 'search', placeholder: 'Search', attr: { 'aria-label': 'Search' } }); this.typed.oninput = () => { this.q = this.typed.value.trim().toLowerCase(); this.again(); };
    const b = this.lit = row.createEl('button', { cls: 'wb-filter', attr: { 'aria-label': 'Filter', 'aria-expanded': 'false' } }); setIcon(b, 'list-filter');
    this.panel = t.createDiv({ cls: 'wb-facets' }); const picks = this.panel.createDiv({ cls: 'wb-picks' }); picks.dataset.at = ''; extra?.(this.panel); this.panel.hide();
    b.onclick = () => { const on = !this.panel.isShown(); this.panel.toggle(on); b.setAttr('aria-expanded', String(on)); };
  }
  /** Whether anything is left out. */
  get on(): boolean { return !!this.q || Object.values(this.by).some(Boolean); }
  /** Offers what there is now to choose from. */
  fill(facets: Facet<T>[], all: T[], extra = false): void {
    this.facets = facets; const at = this.panel.querySelector<HTMLElement>('.wb-picks')!, open = at.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined; at.empty();
    for (const f of facets) {
      const l = [...new Set(all.flatMap(x => f.of(x)))].filter(Boolean).sort(natural), v = this.by[f.key] ?? '', more = l.length ? f.more ?? [] : [];
      const label = at.createEl('label', { cls: 'wb-facet' }); label.createSpan({ text: f.name }); const s = label.createEl('select', { cls: 'dropdown', attr: { 'aria-label': f.name } }); s.dataset.key = f.key;
      s.createEl('option', { value: '', text: 'Any' }); for (const [k, n] of more) s.createEl('option', { value: k, text: n }); for (const n of l) s.createEl('option', { value: '=' + n, text: n });
      s.disabled = !l.length; s.value = v; if (s.value !== v) s.value = this.by[f.key] = ''; s.onchange = () => { this.by[f.key] = s.value; this.again(); }; if (open === f.key) s.focus();
    }
    const n = facets.filter(f => this.by[f.key]).length + Number(extra); this.lit.toggleClass('is-on', n > 0); this.lit.setAttr('aria-label', n ? `Filter: ${n} in use` : 'Filter');
  }
  /** `words` are what the search looks through. */
  fits(x: T, words: readonly string[]): boolean {
    return (!this.q || words.some(w => w.toLowerCase().includes(this.q))) && this.facets.every(f => { const v = this.by[f.key]; return !v || (v.startsWith('=') ? f.of(x).includes(v.slice(1)) : f.more?.find(m => m[0] === v)?.[2](x) ?? true); });
  }
}
