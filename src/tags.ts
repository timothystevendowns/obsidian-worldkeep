// A map or the calendars in any note, from a block that names it, and each place's own map on its page.
import { App, FuzzySuggestModal, MarkdownRenderChild, MarkdownView, Plugin, TAbstractFile, TFile } from 'obsidian';
import { Kind, Live } from './live';
import type { World } from './world';
import { inners } from './world/atlas';
import { last } from './world/index';
import { LINE_TAG, MAP_TAG, asked, mapNamed, renamed, shows } from './world/tags';

const bare = (p: string) => p.replace(/\.md$/, '').normalize('NFC');

class Tag extends MarkdownRenderChild {
  private live?: Live; private at = '';
  constructor(private world: World, private el: HTMLElement, private kind: Kind, private said: string) { super(el); el.addClass('worldkeep-tag'); }
  onload(): void { void this.draw(); this.register(this.world.listen(() => { if (this.el.isConnected) void this.draw(); })); }
  private say(text: string): void { if (this.live) this.removeChild(this.live); this.live = undefined; this.at = ''; this.el.empty(); this.el.createDiv({ cls: 'worldkeep-message', text }); }
  private async draw(): Promise<void> {
    const { index, on, line, problem } = await this.world.state(); let place: string | undefined;
    if (this.kind === 'timeline') { if (!line) return this.say(problem ?? 'The calendars can’t be read.'); }
    else {
      if (!on.world) return this.say('The world is turned off in Worldkeep’s settings.');
      const to = mapNamed(this.said, index); if (!to) { const all = inners(index).map(m => m.name); return this.say(`There is no map called ${this.said}.${all.length ? ` These have one: ${all.join(', ')}.` : ''}`); } place = to.on;
    }
    const at = `${this.kind} ${place ?? ''}`; if (this.live && at === this.at) { void this.live.refresh(); return; }
    if (this.live) this.removeChild(this.live); this.el.empty(); this.at = at;
    const live = new Live(this.world, this.el.createDiv(), this.kind, false); live.on = place; this.live = this.addChild(live);
  }
}

class MapChooser extends FuzzySuggestModal<{ name: string; tag: string }> {
  constructor(app: App, private all: { name: string; tag: string }[], private chosen: (tag: string) => void) { super(app); this.setPlaceholder('Which map?'); }
  getItems() { return this.all; }
  getItemText(m: { name: string }): string { return m.name; }
  onChooseItem(m: { tag: string }): void { this.chosen(m.tag); }
}

export function tags(plugin: Plugin, world: World): void {
  const { app } = plugin, block = (tag: string, name = '') => `\`\`\`${tag}\n${name ? name + '\n' : ''}\`\`\`\n`;
  plugin.registerMarkdownCodeBlockProcessor(MAP_TAG, (source, el, ctx) => { ctx.addChild(new Tag(world, el, 'globe', asked(source))); });
  plugin.registerMarkdownCodeBlockProcessor(LINE_TAG, (_, el, ctx) => { ctx.addChild(new Tag(world, el, 'timeline', '')); });
  plugin.addCommand({ id: 'put-map', name: 'Put a map of the world or a place in this note', editorCallback: async editor => {
    const { index, setup } = await world.state(), all = inners(index), twice = (n: string) => all.filter(m => m.name.toLowerCase() === n.toLowerCase()).length > 1;
    new MapChooser(app, [{ name: `${setup.name} (the world)`, tag: '' }, ...all.map(m => ({ name: m.name, tag: twice(m.name) ? m.path : m.name }))], tag => editor.replaceSelection(block(MAP_TAG, tag))).open();
  } });
  plugin.addCommand({ id: 'put-calendar', name: 'Put the calendars in this note', editorCallback: editor => editor.replaceSelection(block(LINE_TAG)) });

  // A place's own map stands under the properties of its note, without a word of it in the note.
  const own = new Map<MarkdownView, { key: string; el: HTMLElement; tag: Tag }>(); let doing = false, again = false;
  const off = (v: MarkdownView) => { const o = own.get(v); if (!o) return; own.delete(v); plugin.removeChild(o.tag); o.el.remove(); };
  const look = async (): Promise<void> => {
    if (doing) { again = true; return; } doing = true;
    try {
      const views = app.workspace.getLeavesOfType('markdown').map(l => l.view).filter((v): v is MarkdownView => v instanceof MarkdownView); for (const v of own.keys()) if (!views.includes(v)) off(v);
      if (!views.length) return; const { index, on } = await world.state();
      for (const v of views) {
        const path = v.file ? bare(v.file.path) : '', read = v.getMode() === 'preview', raw = !read && !!v.getState().source;
        const key = on.world && path && !raw && shows(path, index) ? `${path} ${read}` : '', had = own.get(v); if (had && had.key === key && had.el.isConnected) continue; off(v); if (!key) continue;
        const text = read ? undefined : v.contentEl.querySelector('.markdown-source-view .cm-sizer > .cm-contentContainer'), head = read ? v.contentEl.querySelector('.markdown-reading-view .markdown-preview-sizer > .mod-header') : text?.parentElement; if (!head) continue;
        const el = createDiv({ cls: 'worldkeep-own' }); head.insertBefore(el, text ?? null); own.set(v, { key, el, tag: plugin.addChild(new Tag(world, el, 'globe', path)) });
      }
    } catch (e) { console.error('Worldkeep', e); }
    finally { doing = false; if (again) { again = false; void look(); } }
  };
  const soon = () => void look(), { workspace } = app;
  workspace.onLayoutReady(() => { soon(); plugin.registerEvent(workspace.on('layout-change', soon)); plugin.registerEvent(workspace.on('file-open', soon)); plugin.register(world.listen(soon)); });
  plugin.register(() => { for (const v of [...own.keys()]) off(v); });

  // The blocks keep to their places as these get new names.
  plugin.registerEvent(app.vault.on('rename', async (f: TAbstractFile, from: string) => {
    if (!(f instanceof TFile) || f.extension !== 'md') return; const to = bare(f.path), was = bare(from);
    try {
      const { index } = await world.state(); if (!inners(index).some(m => m.path === to)) return;
      for (const p of index.all) { const text = index.text(p); if (!text.includes(MAP_TAG) || renamed(text, was, to) === text) continue; const n = app.vault.getMarkdownFiles().find(f => bare(f.path) === p); if (n) await app.vault.process(n, t => renamed(t, was, to)); }
    } catch (e) { console.error('Worldkeep', e); }
  }));
}
