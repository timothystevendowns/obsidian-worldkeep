// The buttons that connect an AI, and what they hand out, against a copy of a vault.
// npm run try:ai <copy of a vault> <folder for the pictures>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault, out }) => {
  const at = `app.setting.activeTab.containerEl`, says = `${at}.querySelector('.wb-ways-says').textContent`, press = w => js(`${at}.querySelector('[data-way=${w}]').click();1`);
  await js(`app.setting.open();app.setting.openTabById('worldkeep');1`); await until(`!!${at}.querySelector('.wb-ways')`); await js(`${at}.querySelector('.wb-ways').scrollIntoView({block:'center'});1`);
  check('three buttons, each with a mark', await js(`[...${at}.querySelectorAll('.wb-ways button')].map(b=>b.textContent+b.querySelectorAll('svg path').length).join()`) === 'ChatGPT1,Claude1,MCP1'); check('and nothing said yet', await js(says) === '');
  // Nothing goes in this person's own folders or clipboard, and no other app opens.
  const home = join(out, 'home'), list = join(home, '.agents/plugins/marketplace.json');
  await js(`window.trialSaved=[];HTMLAnchorElement.prototype.click=function(){const n=this.download;fetch(this.href).then(r=>r.arrayBuffer()).then(b=>trialSaved.push([n,btoa(new Uint8Array(b).reduce((s,x)=>s+String.fromCharCode(x),''))]))};for(const w of [window,${at}.win])w.navigator.clipboard.writeText=async t=>{window.trialCopied=t};require('electron').shell.openExternal=async u=>{window.trialOpened=u};require('os').homedir=()=>${JSON.stringify(home)};1`);
  await press('claude'); await until(`trialSaved.length===1&&/downloads/.test(${says})`); const [n, b] = JSON.parse(await js(`JSON.stringify(trialSaved[0])`)), pack = join(out, n); writeFileSync(pack, Buffer.from(b, 'base64')); check(`${n} can be unpacked`, n === 'Worldkeep.mcpb' && /No errors/.test(execFileSync('unzip', ['-t', pack]).toString()));
  await press('mcp'); await until(`/copied/.test(${says})`); { const { command, args } = JSON.parse(await js(`trialCopied`)).mcpServers.worldkeep; check('the settings name a program and this vault', command === 'node' && existsSync(args[0]) && args[0].startsWith(vault) && args[1] === vault); }
  await press('chatgpt'); await until(`/Click Install/.test(${says})`); check('only the last one is marked', await js(`[...${at}.querySelectorAll('.wb-ways button')].map(b=>b.getAttribute('aria-pressed')).join()`) === 'true,false,false');
  { const w = await js(`(async()=>{const w=${at}.ownerDocument;return w===document})()`); console.log('note  settings in the main window:', w); }
  await js(`(async()=>{const {remote}=require('electron');const w=${at}.win.electronWindow??remote.getCurrentWindow(),i=await w.webContents.capturePage();require('fs').writeFileSync(${JSON.stringify(join(out, 'settings.png'))},i.toPNG());return 1})()`).catch(e => console.log('note  no picture', e.message));
  const p = JSON.parse(readFileSync(list, 'utf8')).plugins[0], dir = join(home, p.source.path), m = JSON.parse(readFileSync(join(dir, 'mcp.json'), 'utf8')).mcpServers.worldkeep, args = m.args.map(a => a.replace('${PLUGIN_ROOT}', dir));
  check('its page is opened in ChatGPT', await js(`trialOpened`) === `codex://plugins/worldkeep?marketplacePath=${encodeURIComponent(list)}`);
  const say = (...l) => execFileSync(m.command, args, { input: l.map((m, i) => JSON.stringify({ jsonrpc: '2.0', id: i, ...m })).join('\n') + '\n', env: { PATH: '/usr/bin:/bin' }, maxBuffer: 1e8 }).toString().trim().split('\n').map(x => JSON.parse(x)), use = (name, a = {}) => ({ method: 'tools/call', params: { name, arguments: a } });
  const [hi, guide, made] = say({ method: 'initialize', params: { protocolVersion: '2025-06-18' } }, use('world_guide'), use('add_character', { name: 'Trial Ann', about: 'Made by an AI.' })); check('the program answers and knows the world', hi.result.serverInfo.name === 'worldkeep' && /## This world/.test(guide.result.content[0].text) && !made.result.isError);
  await js(`app.setting.close();app.commands.executeCommandById('worldkeep:open-characters');1`); await until(`/Trial Ann/.test(document.querySelector('.workspace-leaf-content[data-type=worldkeep-characters]')?.textContent??'')`, 30); await wait(.5); check('what it made is in the plugin at once', /Made by an AI/.test(readFileSync(join(vault, 'Characters/Trial Ann.md'), 'utf8'))); await shot('made');
});
