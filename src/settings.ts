// Worldkeep's page in Obsidian's settings: what it does, and the way to the settings of each part.
import { PluginSettingTab, Setting } from 'obsidian';
import LOGO from './logo.png';
import type Worldkeep from './main';
import { connectButtons } from './connect';
import { ALL_FEATURES, FEATURES, needs } from './world/features';


/** Closes the settings, which can be a window of their own, and brings the vault's own window to the front rather than another vault's. */
function leave(app: any): void { app.setting.close(); (window as any).electronWindow?.focus?.(); }

export class SettingsPage extends PluginSettingTab {
  constructor(private plugin: Worldkeep) { super(plugin.app, plugin); }
  display(): void {
    const at = this.containerEl, on = this.plugin.on; at.empty();
    // The logo is a cut-out, so that it takes the colour of the text in any theme.
    const head = at.createDiv({ cls: 'wb-logo' }), mark = head.createDiv({ attr: { role: 'img', 'aria-label': 'The Worldkeep logo' } }); mark.style.setProperty('mask-image', `url(${LOGO})`); mark.style.setProperty('-webkit-mask-image', `url(${LOGO})`); head.createDiv({ cls: 'wb-logo-name', text: 'Worldkeep' });
    new Setting(at).setDesc('Turn on what you want to use. Turning something off hides it and never changes your notes, so you can turn it on again at any time.');
    for (const f of ALL_FEATURES) {
      const { name, says } = FEATURES[f], n = needs(f), stuck = !!n && !on[n], s = new Setting(at).setName(name).setDesc(says + (stuck ? ` Turn on ${FEATURES[n!].name} to use it.` : '')).setDisabled(stuck);
      if (on[f]) s.addButton(b => b.setButtonText(FEATURES[f].settings).onClick(() => { leave(this.app); void this.plugin.settingsOf(f); }));
      s.addToggle(t => { t.setValue(on[f]).setDisabled(stuck).onChange(v => void this.plugin.turnFeature(f, v).then(() => { const top = at.scrollTop; this.display(); at.scrollTop = top; })); t.toggleEl.setAttr('aria-label', name); });
    }
    new Setting(at).setName('Connect Worldkeep to AI').setDesc('It can read and add to the notes in this vault. What it reads goes to the company that runs it.').settingEl.addClass('wb-ways-head');
    connectButtons(this.app, at, this.plugin.manifest.version, this.plugin.manifest.dir ?? `${this.app.vault.configDir}/plugins/${this.plugin.manifest.id}`);
  }
}
