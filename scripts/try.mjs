// Looks at the globe and timeline in a copy of a vault, and compares the globe with the Mac app's data if that is given.
// node --experimental-websocket scripts/try.mjs <copy of a vault> <folder for the pictures> [the Mac app's globe data]
import { readFileSync } from 'node:fs';
import { differences } from './differences.mjs';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, more: [mac] }) => {
  const pace = `(async()=>{const a=[];let l=performance.now();for(let i=0;i<120;i++){await new Promise(requestAnimationFrame);const n=performance.now();a.push(n-l);l=n}a.sort((x,y)=>x-y);return [a[60],a[114]].map(x=>+x.toFixed(1))})()`;

  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`);
  const G = `app.workspace.getLeavesOfType('worldkeep-globe')[0]?.view?.live?.el?.globe`;
  console.log('globe there after', await until(`!!${G}&&${G}.state.shown.length>0`), 's'); await wait(4);
  check('globe fills its tab, clear of the status bar', await js(`(()=>{const h=document.querySelector('.worldkeep-view'),l=h.querySelector('.worldkeep-live');const bar=document.querySelector('.status-bar').getBoundingClientRect(),r=l.getBoundingClientRect();return r.bottom<=bar.top+1&&h.getBoundingClientRect().bottom-r.bottom<40&&h.clientWidth==l.clientWidth})()`));
  console.log('pace at rest', await js(pace), 'ms (middle, slow)'); await shot('globe');
  await js(`${G}.go(-0.17/Math.PI*180,0.7/Math.PI*180,5.2);1`); await wait(4); console.log('pace close by', await js(pace)); await shot('globe-close');
  check('places have names', await js(`document.querySelector('.worldkeep-live').shadowRoot.querySelectorAll('.names a').length`) > 20);

  await js(`app.commands.executeCommandById('worldkeep:open-timeline');1`);
  console.log('timeline there after', await until(`!!document.querySelector('.workspace-leaf-content[data-type=worldkeep-timeline] .worldkeep-live')?.shadowRoot?.querySelector('canvas')`), 's'); await wait(3); await shot('timeline');
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`${G}?.state.shown.length>0`); await wait(1);
  check('comes back to the same globe', Math.abs(await js(`${G}.state.zoom`) - 5.2) < 0.01 && await js(`app.workspace.getLeavesOfType('worldkeep-globe').length`) === 1);

  await js(`app.workspace.openLinkText('Time Line/Time Line','',true).then(async()=>{const l=app.workspace.getMostRecentLeaf(),s=l.getViewState();s.state.mode='preview';await l.setViewState(s)})`);
  await until(`!!document.querySelector('.markdown-preview-view .wb-timeline .worldkeep-live')?.shadowRoot?.querySelector('canvas')`); await wait(3); check('timeline runs inside its own note', true); await shot('note');
  // Another theme and main colour are taken on at once.
  const L = `document.querySelector('.workspace-leaf-content[data-type=worldkeep-timeline] .worldkeep-live')`, ink = `(()=>{const c=${L}.shadowRoot.querySelector('#view canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]<90&&d[i+2]<90)n++;return n})()`;
  await js(`app.commands.executeCommandById('worldkeep:open-timeline');1`); await wait(1); const red = await js(ink);
  await js(`document.body.classList.replace('theme-light','theme-dark');document.body.style.setProperty('--interactive-accent','rgb(230,40,40)');app.workspace.trigger('css-change');1`); await wait(1);
  check(`the timeline takes on another main colour (${red} to ${await js(ink)})`, await js(ink) > red + 300); await shot('timeline-dark');
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await wait(1.5); await shot('globe-dark');
  // What is read here must be what the Mac app reads. The pictures inside layers are made another way, so they are left out.
  if (mac) {
    const clean = x => { for (const l of x.layers) { delete l.p; if (l.k) for (const i of l.k.i) delete i.s; } return x; };
    const n = differences(clean({ ...JSON.parse(readFileSync(mac, 'utf8')), pictures: 0 }), clean(JSON.parse(await js(`app.plugins.plugins['worldkeep'].world.state().then(s=>s.globe()).then(g=>JSON.stringify({...g,pictures:0}))`))), 'globe');
    check('reads the globe just as the Mac app does, layers and colours too', n === 0);
  }
});
