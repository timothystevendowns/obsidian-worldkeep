// The moon that World settings used to put in the sky as a layer. Moons are places now, so that one becomes a place.
import { Notice } from 'obsidian';
import { makePlace } from './placing';
import type { World } from './world';
import { apply, current } from './world/edits';
import { LAYERS } from './world/assets';
import { MOON } from './world/kinds';
import { usual } from './world/moons';

/** Only the layer just as it was made. One that was changed, or is another, stays. */
const ours = (t: string): boolean => { if (t.length !== 3496) return false; let h = 0; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) >>> 0; return h === 684091740; };
export async function adoptMoon(world: World): Promise<void> {
  const path = `${LAYERS}Moon.html`, before = await current(world.app, path); if (before == null || !ours(before)) return;
  const { index, setup } = await world.state(), name = ['Moon', 'The Moon', 'The New Moon'].find(n => !index.names.has(n.toLowerCase())); if (!name) return;
  if (!index.places.some(p => index.typeOf(p) === MOON)) { const { size, far } = usual(setup.km); await makePlace(world, { path: '', name, kind: MOON, within: index.world, size, far }, ''); new Notice(`Moons are places now. Yours is called “${name}”: you can change its size, picture and distance in Places.`, 12000); }
  await apply(world.app, [{ path, before, after: undefined }], '');
}
