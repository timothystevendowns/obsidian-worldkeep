// A new road, drawn with the mouse on the world and saved, in a copy of a vault with a map.
// node --experimental-websocket scripts/try-paths.mjs <copy of a vault> <folder for the pictures>
import { trial } from './obsidian.mjs';
await trial(async ({ js, until, wait, shot, check, send }) => {
  const V = `app.workspace.getLeavesOfType('worldkeep-globe')[0].view`, E = `${V}.live.el`, G = `${E}.shadowRoot`, kept = () => js(`(async()=>{const f=app.vault.getFiles().filter(f=>f.path.startsWith('Worldkeep/')&&/^(json|html)$/.test(f.extension));return (await Promise.all(f.map(f=>app.vault.read(f)))).join('\\n').includes('Mill Road')})()`);
  await js(`document.head.append(Object.assign(document.createElement('style'),{textContent:'.notice-container{display:none}'}));app.commands.executeCommandById('worldkeep:open-globe');1`); await until(`!!${E}.globe`, 60); await until(`!${V}.plugin.world.maker.busy`, 60); await wait(3);
  await js(`${V}.editor.newPath();1`); await until(`!!${E}.sketch?.now`, 10); await wait(.8); const [x, y, w] = await js(`(()=>{const r=${G}.querySelector('canvas').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]})()`);
  const mouse = (type, a, b) => send('Input.dispatchMouseEvent', { type, x: a, y: b, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); await mouse('mousePressed', x - w * .08, y); for (let i = 1; i <= 16; i++) { await mouse('mouseMoved', x - w * .08 + w * .01 * i, y + Math.sin(i / 3) * 12); await wait(.03); } await mouse('mouseReleased', x + w * .08, y); await wait(.6);
  const name = `${G}.querySelector('.sketchbox>input')`; await js(`${name}.focus();1`); await send('Input.insertText', { text: 'Mill Road' }); await wait(.3); await shot('drawn');
  const look = await js(`(()=>{const lum=c=>{const m=c.match(/[\\d.]+/g).map(Number);return (m[0]*.3+m[1]*.59+m[2]*.11)},s=getComputedStyle(${name});return [lum(s.color),lum(s.backgroundColor)]})()`); check(`the name can be read: ${look.map(Math.round)}`, Math.abs(look[0] - look[1]) > 90);
  await js(`(()=>{const b=[...${G}.querySelectorAll('.sketchbox button')].find(b=>/Save/.test(b.textContent));if(!b||b.disabled)throw new Error(${G}.querySelector('.sketchbox').textContent);b.click();return 1})()`); await wait(4); check('the road is kept', await kept()); await shot('saved');
});
