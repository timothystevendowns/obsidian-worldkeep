// What a world can have in its sky. Each is a layer like any other, put in the folder for layers. Moons are places, and get a layer that isn't in any file.
import MOON from 'text:./sky/Moon.glsl';
import STARS from 'text:./sky/Stars.html';
import SUN from 'text:./sky/Distant Sun.html';
import NIGHT from 'text:./sky/Day and Night.html';
import { LAYERS } from './world/assets';
import type { Layer } from './world/layers';
import { Moon, drawnAs } from './world/moons';

/** `round` is for one that only a globe has room for. */
export const SKY: { name: string; about: string; round: boolean; html: string }[] = [
  { name: 'Stars', about: 'Stars', round: true, html: STARS }, { name: 'Distant Sun', about: 'Sun', round: true, html: SUN }, { name: 'Day and Night', about: 'Day and night, with lights in towns', round: false, html: NIGHT },
];
/** Whether each of those is in the vault: as it was made, or `own` if it was changed or is another. */
export type Skies = Record<string, 'ours' | 'own' | undefined>;
export const skyFile = (name: string): string => `${LAYERS}${name}.html`;
/** The layer that draws a moon. `picture` is the address of what goes round it, and it is there from day `s` to day `e`. */
export function moonLayer(m: Moon, km: number, picture?: string, s?: number, e?: number, sea = '#3f7fb8'): Layer {
  const { wide, far } = drawnAs(m, km), x = (n: number) => n.toFixed(5);
  return { n: m.name, l: [], o: true, ...(picture ? { p: picture } : {}), m: { d: m.days, o: m.ahead, s, e }, s: `const float DAYS = ${x(m.days)}, FAR = ${x(far)}, WIDE = ${x(wide)};\nconst bool DRAWN = ${!!picture}, SEA = ${!!m.world};\nconst vec3 BARE = vec3(${m.world ? [1, 3, 5].map(i => x(parseInt(sea.slice(i, i + 2), 16) / 255)).join(', ') : '.40, .40, .41'});\n${MOON}` };
}
