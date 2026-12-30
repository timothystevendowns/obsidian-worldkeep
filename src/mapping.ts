// The part of a card where a map is chosen: one of the vault's pictures, one from the computer, or one that is drawn here.
import { App, ButtonComponent, setIcon } from 'obsidian';
import { DrawCard } from './drawing';
import { offers } from './forms';
import { drawn } from './world/drawing';
import { folder } from './world/edits';
import { MAPS } from './world/assets';
import { fileName } from './world/note';
import { last } from './world/index';
import { pictures } from './world/setup';

/** A picture that isn't in the vault yet. `over` is the file it takes the place of, if it is a drawing that was gone on with. */
export interface Fresh { data: ArrayBuffer; ended: string; url: string; over?: string; wide: boolean }
const wideOf = async (url: string): Promise<boolean> => { const i = new Image(); i.src = url; await i.decode(); return Math.abs(i.naturalWidth / i.naturalHeight - 2) < 0.04; };

export class MapField {
  fresh?: Fresh;
  /** `file` is the picture chosen now. `set` is told of another, and whether it is twice as wide as it is high, if that is known. */
  constructor(private app: App, private files: string[], private of: { label: string; hint: string; name(): string; file(): string | undefined; wide(): boolean; set(file: string | undefined, wide?: boolean): void }) {}
  private known = new Map<string, ReturnType<typeof drawn>>();
  /** Whether a map is chosen, or waits to be saved. */
  get has(): boolean { return !!this.fresh || !!this.of.file(); }
  private take(f: Fresh): void { this.drop(); this.fresh = f; this.of.set(f.over, f.wide); }
  private drop(): void { if (this.fresh) URL.revokeObjectURL(this.fresh.url); this.fresh = undefined; }
  /** `none` is written where the picture would be, if there is a place for one that isn't there yet. */
  draw(g: HTMLElement, none?: string): void {
    const { of, fresh } = this, now = of.file(), frame = none == null ? undefined : g.createDiv({ cls: 'wb-map-frame' }), hold = g.createDiv({ cls: 'wb-box' }), called = () => fresh && !fresh.over ? 'A new picture' : now ? last(now) : '', i = hold.createEl('input', { type: 'text', cls: 'wb-wide', value: called(), placeholder: of.hint, attr: { 'aria-label': of.label } });
    offers(i, () => { const q = i.value.trim().toLowerCase(); return pictures(this.files).filter(f => f !== now && f.toLowerCase().includes(q)).slice(0, 40).map(f => ({ name: last(f), link: f, detail: f.split('/').slice(0, -1).join('/'), key: f })); }, c => { this.drop(); of.set(c.link); });
    i.addEventListener('change', () => { if (!i.value.trim()) { this.drop(); of.set(undefined); } else window.setTimeout(() => { i.value = called(); }, 200); });
    const row = g.createDiv({ cls: 'wb-across wb-map-ways' }), file = now && this.app.vault.getFileByPath(now); let was = fresh ? drawn(new Uint8Array(fresh.data)) : now ? this.known.get(now) : undefined;
    const b = new ButtonComponent(row).onClick(() => new DrawCard(this.app, of.name(), was, of.wide(), d => this.take({ data: d.data, ended: 'png', url: URL.createObjectURL(new Blob([d.data], { type: 'image/png' })), wide: d.wide, ...(was && now ? { over: now } : {}) })).open()), say = () => { b.buttonEl.empty(); setIcon(b.buttonEl.createSpan(), 'brush'); b.buttonEl.appendText(was ? 'Edit drawing' : 'Draw a map'); }; b.buttonEl.addClass('wb-both'); say();
    const up = new ButtonComponent(row).setTooltip('Upload a picture of a map').onClick(() => {
      const f = createEl('input', { type: 'file', attr: { accept: 'image/png,image/jpeg,image/webp' } }); f.onchange = async () => { const p = f.files?.[0]; if (!p) return; const url = URL.createObjectURL(p); try { this.take({ data: await p.arrayBuffer(), ended: p.name.match(/\.(png|jpe?g|webp)$/i)?.[1]?.toLowerCase() ?? 'png', url, wide: await wideOf(url) }); } catch { URL.revokeObjectURL(url); i.value = ''; i.placeholder = 'That file isn’t a picture'; } }; f.click();
    }); setIcon(up.buttonEl.createSpan(), 'upload'); up.buttonEl.appendText('Upload'); up.buttonEl.addClass('wb-both');
    // Another place to draw a map. It has no way in for other apps, so its map comes back as a picture that is uploaded here.
    const out = new ButtonComponent(row).setTooltip('Open inkarnate.com. Draw a map there, export it, then upload the picture here.').onClick(() => { window.open('https://inkarnate.com'); }); setIcon(out.buttonEl.createSpan(), 'external-link'); out.buttonEl.appendText('Inkarnate'); out.buttonEl.addClass('wb-both');
    if (now && file && file.extension.toLowerCase() === 'png' && !fresh && !this.known.has(now)) void this.app.vault.readBinary(file).then(d => { was = drawn(new Uint8Array(d)); this.known.set(now, was); say(); });
    const src = fresh?.url ?? (file ? this.app.vault.getResourcePath(file) : undefined); if (src) (frame ?? g).createEl('img', { cls: 'wb-map-small', attr: { src, alt: '' } }); else if (frame) { setIcon(frame.createSpan(), 'map'); frame.createSpan({ text: none! }); }
  }
  /** Puts the new picture in the vault, if there is one, and says which file it is. `back` takes it out again. */
  async save(name: string): Promise<{ file?: string; back(): Promise<void> }> {
    const { app, fresh: f } = this; if (!f) return { file: this.of.file(), back: async () => {} }; const old = f.over && app.vault.getFileByPath(f.over);
    if (old) { const was = await app.vault.readBinary(old); await app.vault.modifyBinary(old, f.data); return { file: old.path, back: async () => { await app.vault.modifyBinary(old, was); } }; }
    const base = `${MAPS}Image - Map - ${fileName(name) || 'New Map'}`; let path = `${base}.${f.ended}`; for (let n = 2; app.vault.getAbstractFileByPath(path); n++) path = `${base} ${n}.${f.ended}`;
    await folder(app, MAPS.replace(/\/$/, '')); const made = await app.vault.createBinary(path, f.data); return { file: path, back: async () => { await app.fileManager.trashFile(made); } };
  }
  /** Once it is saved. */
  settled(): void { this.drop(); }
}
