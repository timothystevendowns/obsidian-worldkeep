// Gets the website's pages ready in a copy of a vault, compares them with the ones there before, runs them as Obsidian Publish would, and undoes it.
// node --experimental-websocket scripts/try-website.mjs <copy of a vault> <folder for the pictures>
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';
import { differences } from './differences.mjs';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault, more }) => {
  const read = p => readFileSync(join(vault, p), 'utf8'), LINE = 'Time Line/Time Line.md', WORLD = 'Locations/All Nimria.md', files = [LINE, WORLD, 'publish.js', 'publish.css', 'Playing The Game/Statistics/Statistics.md'];
  const data = (t, kind) => { const raw = Buffer.from(t.match(new RegExp(`wb-${kind}-data"[^>]*>([^<]*)<`))[1].replace(/\s/g, ''), 'base64'); return JSON.parse(kind === 'globe' ? raw : inflateRawSync(raw)); };
  const before = files.map(read), rest = t => t.replace(/<div class="wb-(globe|timeline)">[\s\S]*?\n\n/, '');
  const made = await js(`(async()=>{const t=performance.now();app.commands.executeCommandById('worldkeep:website');for(let i=0;i<600;i++){await sleep(100);const n=[...document.querySelectorAll('.notice')].find(n=>/^Ready|up to date already|missing|can.t/.test(n.textContent));if(n)return [((performance.now()-t)/1000).toFixed(1)+' s',n.textContent]}return ['never']})()`);
  console.log('note ', made.join(': ')); await shot('ready'); check('it is ready', /Ready/.test(made[1]));
  const after = files.map(read);
  check(`the pages hold what they did (${after.map((t, i) => `${before[i].length >> 10} to ${t.length >> 10} KB`).join(', ')})`, [0, 1].every(i => rest(before[i]) === rest(after[i])));
  // The page was last written before long events had notes, so it differs until the website is made ready again.
  console.log('note  places in the timeline that differ from the last export:', differences(data(before[0], 'timeline'), data(after[0], 'timeline'), 'timeline'));
  const g = [before[1], after[1]].map(t => { const d = data(t, 'globe'); console.log('note  layers', d.layers.map(l => `${l.n} ${JSON.stringify(l).length >> 10} KB`).join(', ')); return d; });
  for (const d of g) for (const l of d.layers) { delete l.p; if (l.k) for (const i of l.k.i ?? []) delete i.s; }
  console.log('note  places in the globe that differ from the last export:', differences(g[0], g[1], 'globe'));
  check('no address in it only works in one window', !/blob:|app:\/\//.test(JSON.stringify(data(after[1], 'globe'))));
  const part = (t, n) => t.slice(t.indexOf(`// BEGIN WORLDKEEP ${n}`), t.indexOf(`// END WORLDKEEP ${n}`));
  check('the rest of publish.js is as it was', after[2].slice(0, after[2].indexOf('// BEGIN WORLD')) === before[2].slice(0, before[2].indexOf('// BEGIN WORLD')));
  // As on the site: Publish's own style (style sheet given as a third thing, if it is at hand), then this vault's publish.css, and Worldkeep's parts of publish.js.
  const darth = read('Locations/Nimria/The Western Realm/The Shards of Fen/Darth/Darth.md').match(/```wb-map\n([\s\S]*?)```/)?.[1], chart = after[4].match(/<div class="wb-chart" data-chart="year">[\s\S]*?\n\n/)[0], base = more[0] ? readFileSync(more[0], 'utf8') : '', all = after[2].slice(after[2].indexOf('// BEGIN WORLDKEEP'));
  const pages = [['timeline', after[0].match(/<div class="wb-timeline">[\s\S]*?\n\n/)[0]], ['globe', after[1].match(/<div class="wb-globe">[\s\S]*?\n\n/)[0]], ['chart', chart], ...(darth ? [['plan', `<pre><code class="language-wb-map">${darth}</code></pre>`]] : [])];
  const other = 'body{background:#f4ead2}p,li{color:#40301c;font-family:Georgia}h1,h2{font-family:Papyrus}a{color:#b3261e}';
  const pictures = [...data(after[1], 'globe').pictures, ...(darth ? [darth.split('\n')[0]] : [])];
  for (const [look, style, theme, want] of [['own', after[3], 'theme-light', ['rgb(113, 191, 152)', 'rgb(221, 221, 221)', 'Slabo']], ['other', other, 'theme-light', ['rgb(179, 38, 30)', 'rgb(64, 48, 28)', 'Georgia']]])
    for (const [n, block] of look === 'own' ? pages : pages.slice(0, 1)) {
      await js(`(async()=>{document.getElementById('site')?.remove();const f=document.createElement('iframe');f.id='site';f.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:99;border:0';document.body.append(f);const d=f.contentDocument;f.contentWindow.siteInfo={host:'example.invalid',uid:'x',customurl:'y'};
        const w=app.plugins.plugins['worldkeep'].world,at={};for(const p of ${JSON.stringify(pictures)})at['https://example.invalid/access/x/'+p.split('/').map(encodeURIComponent).join('/')]=await w.picture(p);
        const I=f.contentWindow.HTMLImageElement.prototype,src=Object.getOwnPropertyDescriptor(I,'src');Object.defineProperty(I,'src',{get(){return src.get.call(this)},set(v){src.set.call(this,at[v]??v)}});
        d.body.className='${theme}';d.body.innerHTML='<div class="publish-renderer"><div class="markdown-preview-view markdown-rendered" style="max-width:1000px;margin:auto;padding:20px;height:100vh;overflow:auto"><h2>A Page</h2><p>Some words and <a class="internal-link" href="#">a link</a>.</p></div></div>';
        const style=(t)=>{const s=d.createElement('style');s.textContent=t;d.head.append(s)};style(${JSON.stringify(base)});style(${JSON.stringify(style)});const h=d.createElement('div');h.innerHTML=${JSON.stringify(block)};d.querySelector('.markdown-rendered').append(h);const s=d.createElement('script');s.textContent=${JSON.stringify(all)};d.body.append(s)})()`);
      const E = `document.getElementById('site').contentDocument.querySelector('.wb-${n}')`; await until(n === 'chart' ? `!!${E}` : `!!${E}?.shadowRoot`); await wait(n === 'globe' ? 2.5 : 1.2); await shot(`site-${look}-${n}`);
      const got = await js(`(()=>{const c=document.getElementById('site').contentWindow.getComputedStyle(${E});return ['--interactive-accent','--text-normal','--font-interface'].map(k=>c.getPropertyValue(k))})()`); check(`the ${n} takes the ${look} site's look: ${got.join(', ')}`, want.every((w, i) => got[i].includes(w)));
    }
  await js(`document.getElementById('site').remove();[...document.querySelectorAll('.notice button')].find(b=>b.textContent==='Undo').click();1`); await wait(2);
  check('and it can be undone', files.every((p, i) => read(p) === before[i]));
  const day = await js(`(async()=>{const f=app.vault.getMarkdownFiles().find(f=>/^Time Line\\/The Serahic Ages\\/1354-01-/.test(f.path));await app.vault.process(f,t=>t.replace(/^(#+ Events[^\\n]*\\n+)/m,'$1A trial line about [[Darth]].\\n\\n'));return f.path})()`); for (let i = 0; i < 75 && !JSON.stringify(data(read(LINE), 'timeline')).includes('A trial line about'); i++) await wait(1);
  check(`the page follows a change in ${day}`, JSON.stringify(data(read(LINE), 'timeline')).includes('A trial line about') );
});
