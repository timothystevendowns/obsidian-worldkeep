// Worldkeep's page in Obsidian's settings: what it does, and the way to the settings of each part.
import { PluginSettingTab, Setting, requireApiVersion } from 'obsidian';
import type { SettingDefinitionItem } from 'obsidian';
import LOGO from './logo.png';
import type Worldkeep from './main';
import { connectButtons } from './connect';
import { ALL_FEATURES, FEATURES, needs } from './world/features';

/** Closes the settings, which can be a window of their own, and brings the vault's own window to the front rather than another vault's. */
function leave(app: any): void { app.setting.close(); (window as any).electronWindow?.focus?.(); }

interface Row { name: string; desc?: string; aliases?: string[]; searchable?: boolean; render: (s: Setting) => void }

export class SettingsPage extends PluginSettingTab {
  constructor(private plugin: Worldkeep) { super(plugin.app, plugin); }
  /** Obsidian draws these itself, and finds them in its search. */
  getSettingDefinitions(): SettingDefinitionItem[] { return this.rows(); }
  /** An Obsidian from before 1.13 only knows this way. */
  display(): void { const at = this.containerEl; at.empty(); for (const r of this.rows()) { const s = new Setting(at).setName(r.name); if (r.desc) s.setDesc(r.desc); r.render(s); } }
  private again(): void { const at = this.containerEl, top = at.scrollTop; if (requireApiVersion('1.13.0')) this.update(); else this.display(); at.scrollTop = top; }
  private rows(): Row[] {
    const on = this.plugin.on;
    return [
      { name: 'Worldkeep', searchable: false, render: s => {
        // The logo is a cut-out, so that it takes the colour of the text in any theme.
        const head = s.settingEl; head.empty(); head.addClass('wb-logo'); const mark = head.createDiv({ attr: { role: 'img', 'aria-label': 'The Worldkeep logo' } }); mark.style.setProperty('mask-image', `url(${LOGO})`); mark.style.setProperty('-webkit-mask-image', `url(${LOGO})`); head.createDiv({ cls: 'wb-logo-name', text: 'Worldkeep' });
      } },
      { name: '', desc: 'Turn on what you want to use. Turning something off hides it and never changes your notes, so you can turn it on again at any time.', searchable: false, render: () => {} },
      ...ALL_FEATURES.map((f): Row => {
        const { name, says, settings } = FEATURES[f], n = needs(f), stuck = !!n && !on[n];
        return { name, desc: says + (stuck ? ` Turn on ${FEATURES[n].name} to use it.` : ''), aliases: [settings], render: s => {
          s.setDisabled(stuck); if (on[f]) s.addButton(b => b.setButtonText(settings).onClick(() => { leave(this.app); void this.plugin.settingsOf(f); }));
          s.addToggle(t => { t.setValue(on[f]).setDisabled(stuck).onChange(v => void this.plugin.turnFeature(f, v).then(() => this.again())); t.toggleEl.setAttr('aria-label', name); });
        } };
      }),
      { name: 'Connect to AI', desc: 'It can read and add to the notes in this vault. What it reads goes to the company that runs it.', aliases: ['ChatGPT', 'Claude', 'MCP'], render: s => {
        s.settingEl.addClass('wb-ways-head'); connectButtons(this.app, s.settingEl.createDiv({ cls: 'wb-ways-box' }), this.plugin.manifest.version, this.plugin.manifest.dir ?? `${this.app.vault.configDir}/plugins/${this.plugin.manifest.id}`);
      } },
    ];
  }
}
