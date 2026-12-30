// A list on the left where things lie in one another, and can be folded.
import { setIcon } from 'obsidian';

/** `row` fills in the button of one. While `only` is there, everything in it is shown unfolded, and nothing else is. */
export function branches(list: HTMLElement, kids: Map<string, string[]>, open: Set<string>, only: Set<string> | undefined, name: (p: string) => string, again: () => void, row: (p: string, b: HTMLElement) => void): void {
  const put = (parent: string, deep: number) => {
    for (const p of kids.get(parent) ?? []) {
      if (only && !only.has(p)) continue; const more = (kids.get(p) ?? []).some(k => !only || only.has(k)), shown = !!only || open.has(p), r = list.createDiv({ cls: 'wb-branch' }); r.style.setProperty('--deep', String(deep));
      const t = r.createEl('button', { cls: 'wb-twist' + (shown ? ' is-open' : ''), attr: { 'aria-label': `${shown ? 'Fold' : 'Unfold'} ${name(p)}`, 'aria-expanded': String(shown) } }); setIcon(t, 'chevron-right'); if (!more) t.addClass('is-bare'); t.disabled = !more || !!only; t.onclick = () => { if (!open.delete(p)) open.add(p); again(); };
      row(p, r.createEl('button', { cls: 'wb-side-row' })); if (shown) put(p, deep + 1);
    }
  }; put('', 0);
}
