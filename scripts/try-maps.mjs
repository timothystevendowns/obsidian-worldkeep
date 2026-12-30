// Makes the globe's pictures in a copy of a vault, and compares them with those in another folder, such as the Mac app's.
// node --experimental-websocket scripts/try-maps.mjs <copy of a vault> <folder for the pictures> <folder to compare with>
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, vault, out, more: [theirs] }) => {
  const W = `app.plugins.plugins['worldkeep'].world`, web = 'Worldkeep/Website';
  const age = () => js(`Promise.resolve(app.vault.getFiles().filter(f=>f.path.startsWith('${web}/')).map(f=>f.stat.mtime).join())`);
  await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await wait(3); await until(`!${W}.maker.busy`, 100); await wait(1); const was = await age(); await js(`${W}.again();1`); await wait(4); check('pictures that are up to date are left alone', await age() === was && !await js(`${W}.maker.busy`));
  // How smoothly Obsidian runs meanwhile is measured too.
  const [took, slow] = await js(`(async()=>{const t=performance.now();let l=t,go=true;const a=[];const f=n=>{a.push(n-l);l=n;if(go)requestAnimationFrame(f)};requestAnimationFrame(f);await ${W}.remake();go=false;a.sort((x,y)=>x-y);return [(performance.now()-t)/1000,[.5,.95,1].map(q=>Math.round(a[Math.min(a.length-1,Math.floor(a.length*q))]))]})()`);
  console.log('note  made in', took.toFixed(1), 's; frames meanwhile', slow, 'ms (middle, slow, slowest)'); check('they were all made again', await age() !== was); await wait(3); await shot('globe');
  for (const f of readdirSync(theirs).filter(f => /\.(jpg|png)$/.test(f))) {
    const b = readFileSync(join(theirs, f)).toString('base64');
    const r = await js(`(async()=>{const mine=await createImageBitmap(new Blob([await app.vault.adapter.readBinary(${JSON.stringify(join(web, f))})])),other=await createImageBitmap(await (await fetch('data:image/jpeg;base64,${b}')).blob());
      const px=i=>{const c=new OffscreenCanvas(i.width,i.height).getContext('2d',{willReadFrequently:true});c.drawImage(i,0,0);return c.getImageData(0,0,i.width,i.height).data};if(mine.width!==other.width||mine.height!==other.height)return [mine.width,other.width];
      const a=px(mine),z=px(other);let sum=0,n=0,far=0;for(let i=0;i<a.length;i+=4){for(let c=0;c<3;c++)sum+=Math.abs(a[i+c]*a[i+3]-z[i+c]*z[i+3])/255;const d=Math.abs(a[i]*a[i+3]-z[i]*z[i+3])/255;if(d>24||Math.abs(a[i+3]-z[i+3])>24)far++;n++}return {off:+(sum/n/3).toFixed(2),far:+(far/n*100).toFixed(3)}})()`);
    const size = (await js(`app.vault.getFileByPath(${JSON.stringify(join(web, f))}).stat.size`)) / readFileSync(join(theirs, f)).length; check(`${f}: off by ${r.off} of 255 on average, ${r.far}% far off, ${size.toFixed(2)} times the size`, r.off < 3 && r.far < 0.5);
  }
});
