// The buttons that let an AI's app reach this vault. Nothing is sent anywhere from here: they hand out files, and the app does the rest.
import { App, FileSystemAdapter, Platform, setIcon } from 'obsidian';
import server from 'server:./ai/server.ts';
import guide from './ai/guide.md';
import { addToChatGPT } from './ai/chatgpt';
import { addOn, settings } from './ai/packs';

function handOut(name: string, bytes: Uint8Array): void {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' })); a.href = url; a.download = name; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** Three buttons, and below them what to do next once one is clicked. `folder` is the plugin's own. */
export function connectButtons(app: App, at: HTMLElement, version: string, folder: string): void {
  const disk = app.vault.adapter, row = at.createDiv({ cls: 'wb-ways' }), says = at.createDiv({ cls: 'wb-ways-says setting-item-description', attr: { 'aria-live': 'polite' } });
  if (!Platform.isDesktopApp || !(disk instanceof FileSystemAdapter)) { says.setText('An AI can only be connected on a computer.'); return; }
  const vault = disk.getBasePath(), all: HTMLElement[] = [];
  const way = (icon: string, name: string, run: () => string | Promise<string>) => {
    const b = row.createEl('button', { attr: { 'data-way': icon, 'aria-pressed': 'false' } }); setIcon(b.createSpan(), `wb-${icon}`); b.createSpan({ text: name }); all.push(b);
    b.onclick = async () => { for (const x of all) x.setAttr('aria-pressed', String(x === b)); says.setText('One moment…'); let t: string; try { t = await run(); } catch (e) { console.error('Worldkeep', e); t = e instanceof Error ? e.message : String(e); } if (b.getAttr('aria-pressed') === 'true') says.setText(t); };
  };
  way('chatgpt', 'ChatGPT', async () => await addToChatGPT(server, version, vault, guide) ? 'Click Install on the page that just opened in ChatGPT, then start a new chat. If there is no page, restart ChatGPT and click here again.' : 'ChatGPT couldn’t be opened. Get its desktop app, then click here again.');
  way('claude', 'Claude', () => { handOut('Worldkeep.mcpb', addOn(server, version, vault, [])); return 'Open Worldkeep.mcpb from your downloads and click Install in Claude’s desktop app.'; });
  way('mcp', 'MCP', async () => { const file = `${folder}/ai-server.cjs`; await disk.write(file, server); await at.win.navigator.clipboard.writeText(settings(disk.getFullPath(file), vault)); return 'The settings are copied. Paste them where your AI app keeps its MCP servers, then restart it. It needs Node.js on this computer.'; });
}
