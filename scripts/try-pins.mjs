// An AI builds a world while Obsidian is open: it sets the map and puts down pins, and the World tab follows by itself. In an empty vault.
// node --experimental-websocket scripts/try-pins.mjs <an empty vault> <folder for the pictures>
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { trial } from './obsidian.mjs';
import { server } from './server.mjs';
await trial(async ({ js, until, wait, shot, check, vault, out }) => {
  const E = `app.workspace.getLeavesOfType('worldkeep-globe')[0]?.view.live?.el`, G = `${E}?.globe`, idle = () => until(`!app.plugins.plugins['worldkeep'].world.maker.busy`, 60), shown = n => `${G}?.state?.shown?.includes(${JSON.stringify(n)})`;
  const program = join(out, 'server.cjs'); writeFileSync(program, await server()); const child = spawn(process.execPath, [program, vault], { stdio: ['pipe', 'pipe', 'inherit'] }), waiting = new Map(); let n = 0; createInterface({ input: child.stdout }).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
  const use = (name, args = {}) => new Promise(done => { waiting.set(++n, m => { const r = m.result; if (r.isError) console.log('BAD ', name, r.content[0].text); done(r); }); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method: 'tools/call', params: { name, arguments: args } }) + '\n'); });
  try {
    await js(`app.commands.executeCommandById('worldkeep:open-globe');1`); await wait(1.5);
    await js(`(async()=>{const c=new OffscreenCanvas(2400,1200),g=c.getContext('2d');g.fillStyle='#d8c79a';g.fillRect(0,0,2400,1200);g.fillStyle='#8a9c62';g.fillRect(300,200,1800,800);g.fillStyle='#222';g.font='60px serif';g.fillText('Oakford',560,560);g.fillText('Elmbridge',1560,560);await app.vault.createBinary('My Map.png',await(await c.convertToBlob()).arrayBuffer());return 1})()`); await wait(.5);
    await use('add_place', { name: 'Oakford', type: 'town' }); await use('add_place', { name: 'Elmbridge', type: 'city' }); await use('add_character', { name: 'Ann' }); await use('add_journey', { who: ['Ann'], from: 'Oakford', to: 'Elmbridge', leaves: '320-02-03', arrives: '320-02-09', by: 'horse' });
    await use('set_map', { picture: 'My Map', name: 'Ardra', width: 1200 }); await until(`!!${E}?.shadowRoot?.querySelector('canvas')&&!!${G}`, 60); await idle(); await wait(3); await shot('map'); check('it no longer says that there is only sea', !(await js(`/only sea so far/.test(document.body.textContent)`))); check('the map shows by itself, with nothing on it', !(await js(`${G}.state.shown.length`)));
    const seen = await use('look_at_map', { part: { left: .2, top: .35, width: .25, height: .2 } }); writeFileSync(join(out, 'seen.jpg'), Buffer.from(seen.content[1].data, 'base64')); check('it can look at the map', /Not on it yet: Elmbridge, Oakford/.test(seen.content[0].text));
    await use('put_pins', { pins: [{ place: 'Oakford', x: .27, y: .5 }] }); await until(shown('Oakford'), 20); check('a pin shows by itself', true); await use('put_pins', { pins: [{ place: 'Elmbridge', x: .7, y: .5 }] }); await until(shown('Elmbridge'), 20); await wait(1.5); await shot('pins');
    await use('put_pins', { pins: [{ place: 'Oakford', x: .27, y: .3 }] }); await wait(3); check('a pin that is moved stays one pin', JSON.parse(readFileSync(join(vault, 'Worldkeep/Pins.json'), 'utf8')).pins.length === 2); await shot('moved');
    await idle(); await js(`${G}.follow(['Ann']);1`); await wait(1); check('someone can go from one to the other', await js(`${G}.story.trips.length`) > 0 || await js(`${G}.story.n`) > 1); await js(`${G}.events(.5);1`); await wait(2.5); await shot('journey');
    await use('remove_pin', { place: 'Oakford' }); await until(`!(${shown('Oakford')})`, 20); check('a pin goes by itself, and its place stays', existsSync(join(vault, 'Places/Oakford.md')) || existsSync(join(vault, 'Places/Ardra/Oakford.md')));
  } finally { child.kill(); }
});
