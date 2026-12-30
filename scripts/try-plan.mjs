// The town map in Darth's note, in a copy of a vault: looks, pins, renames and the site. The note must have a wb-map block.
// node --experimental-websocket scripts/try-plan.mjs <copy of a vault> <folder for the pictures>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
const NOTE = 'Locations/Nimria/The Western Realm/The Shards of Fen/Darth/Darth.md';
await trial(async ({ js, until, wait, shot, check, send, vault }) => {
  const read = () => readFileSync(join(vault, NOTE), 'utf8'), P = `[...document.querySelectorAll('.worldkeep-plan')].find(e=>e.isShown()&&e.plan)`, was = read();
  const mode = m => js(`app.workspace.openLinkText(${JSON.stringify(NOTE)},'',false).then(async()=>{const l=app.workspace.getMostRecentLeaf(),s=l.getViewState();s.state.mode='${m}';s.state.source=false;await l.setViewState(s);await new Promise(f=>setTimeout(f,700));l.view.setEphemeralState({line:${read().split('\n').findIndex(l => l.startsWith('```wb-map'))}})})`);
  await js(`app.vault.setConfig('nativeMenus',false);1`);
  for (const m of ['preview', 'source']) {
    await mode(m); await until(`${P}?.plan.state.ok`); await js(`${P}.scrollIntoView({block:'center'});1`); await wait(1); await shot(m); const s = await js(`${P}.plan.state`);
    check(`the map shows in ${m === 'preview' ? 'reading' : 'editing'} view, with ${s.pins} pins and ${s.names} names written`, s.pins === 24 && s.names > 5);
  }
  await js(`${P}.plan.zoom(3);1`); await wait(.5); await shot('close'); check('it zooms', await js(`${P}.plan.state.k`) > 2.9);
  const pick = async (sel, item) => { await js(`(()=>{const h=${P},r=h.getBoundingClientRect(),t=${sel};t.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,composed:true,cancelable:true,clientX:r.left+r.width*.3,clientY:r.top+r.height*.6}))})()`); await until(`!!document.querySelector('.menu')`); await js(`[...document.querySelectorAll('.menu-item')].find(i=>i.textContent==='${item}').click();1`); };
  const undo = async what => { await js(`[...document.querySelectorAll('.notice button')].filter(b=>b.textContent==='Undo').pop().click();1`); await wait(1.2); check(what, read() === was); };
  await pick(`h.shadowRoot.getElementById('view')`, 'New pin here'); await until(`!!document.querySelector('.wb-card input')`); await js(`(()=>{const i=document.querySelector('.wb-card input');i.value='Hide and';i.dispatchEvent(new Event('input'))})()`); await wait(.3); await js(`document.querySelectorAll('.wb-card .wb-row')[1].click();1`); await shot('new-pin'); await js(`document.querySelector('.wb-card .mod-cta').click();1`); await wait(1.5);
  check('a pin is added with its note', /\n[\d.]+ [\d.]+ \[\[[^\]]*Hide and Glory\]\]\n```/.test(read())); check('the map stays where it was', await js(`${P}.plan.state.k`) > 2.9); await undo('and undone');
  await pick(`h.shadowRoot.querySelectorAll('.pin')[1]`, 'Move'); await js(`(()=>{const h=${P},r=h.getBoundingClientRect(),v=h.shadowRoot.getElementById('view');v.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width*.5,clientY:r.top+r.height*.5}))})()`); await wait(1.2);
  check('a pin moves', read() !== was && read().split('\n').filter((l, i) => l !== was.split('\n')[i]).length === 1); await undo('and goes back');
  await pick(`h.shadowRoot.querySelectorAll('.pin')[1]`, 'Delete'); await wait(1.2); check('a pin is deleted', read().split('\n').length === was.split('\n').length - 1); await undo('and comes back');
  await js(`(async()=>{const f=app.vault.getMarkdownFiles().find(f=>f.basename==='The Forge');await app.fileManager.renameFile(f,f.path.replace(/The Forge.md$/,'The Old Forge.md'))})()`); await wait(4); check('a pin follows its note to a new name', /0\.67049 0\.75353 \[\[[^\]]*The Old Forge\]\]/.test(read()));
  await js(`(async()=>{const f=app.vault.getFileByPath('Worldkeep/Maps/Image - Map - Darth.png');await app.fileManager.renameFile(f,'Worldkeep/Maps/Image - Map - Darth City.png')})()`); await wait(4); check('and the map its picture', read().includes('```wb-map\nWorldkeep/Maps/Image - Map - Darth City.png\n'));
  // As on the site.
  const block = read().match(/```wb-map\n([\s\S]*?)```/)[1], script = readFileSync('src/plan/plan.js', 'utf8');
  await js(`(async()=>{const f=document.createElement('iframe');f.id='site';f.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:99;border:0;background:#f7f0e0';document.body.append(f);const d=f.contentDocument;f.contentWindow.siteInfo={host:'example.invalid',uid:'x',customurl:'y'};const w=app.plugins.plugins['worldkeep'].world,u=await w.picture('Worldkeep/Maps/Image - Map - Darth City.png'),I=f.contentWindow.HTMLImageElement.prototype,src=Object.getOwnPropertyDescriptor(I,'src');Object.defineProperty(I,'src',{get(){return src.get.call(this)},set(v){this.wbAsked=v;src.set.call(this,u)}});
    d.body.innerHTML='<style>body{max-width:700px;margin:20px auto}</style><pre><code class="language-wb-map"></code></pre>';d.querySelector('code').textContent=${JSON.stringify(block)};const s=d.createElement('script');s.textContent=${JSON.stringify(script)};d.body.append(s)})()`);
  const E = `[...document.getElementById('site').contentDocument.querySelectorAll('div')].find(e=>e.plan)`; await until(`${E}?.plan.state.ok`); await wait(.7); await shot('site');
  check('it runs on the site, with links to its pages', await js(`(()=>{const r=${E}.shadowRoot;return r.querySelector('img').wbAsked==='https://example.invalid/access/x/Worldkeep/Maps/Image%20-%20Map%20-%20Darth%20City.png'&&/\\/Locations\\/.*The\\+Vantage$/.test(r.querySelector('.pin').href)})()`)); await js(`document.getElementById('site').remove();1`);
});
