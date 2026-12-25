/**
 * The color of a working muscle, everywhere at once. MUSCLE is the switch, one line:
 *   'blood'   what is on: blood under skin, laid see-through on the body: a trace at rest, close to the figure's own tone, and
 *             deeper the harder the muscle works. Helpers show too, fainter, by the shared table of what each lift works
 *             (muscle-parts/). Red and green are then free to mean form, and nothing else.
 *   'violet'  the runner-up: furthest from form red, but it reads as a bruise.
 *   'green'   the two greens from before: the calm one always there, the target muscle alone.
 * Why blood, and the same setting for the 3D lifter: docs/adr/0079.
 */
import { PALETTE } from './figure.js';
import { LIFTS } from './muscle-parts/lifts.js';
import { PARTS } from './muscle-parts/parts.js';
import { shades } from './muscle-parts/shades.js';

export const MUSCLE = 'blood';

/** Each hue at its deepest. None is a color that already says something: red, green, lime, amber, cyan. */
export const HUES = { blood: '#7d1433', violet: '#6a4cb0' };
/** How much of the hue shows at rest, and at full work. */
const REST = 0.2;
const FULL = 0.88;

const GREENS = [PALETTE.idle[1], PALETTE.work[1]];
let hue = null;
/** Put a hue on (tests and tools name one; the page takes MUSCLE). */
export function setMuscle(name = MUSCLE) {
  hue = HUES[name] ?? null;
  [PALETTE.idle[1], PALETTE.work[1]] = hue ? [hue, hue] : GREENS;
}
setMuscle();

/** What the calm layer under the work looks like: solid green, or a trace of the one hue, less of it on a helper. */
export const rest = (id, name) => (hue ? { o: REST * share(id, name) } : {});

/** The app's muscle names -> the shapes the figure has. A part under another muscle, or with no shape in these views, isn't drawn. */
const SHAPE = { shoulders: 'delts', 'lower-back': 'lower-back' };
const levels = new Map();
/** Every muscle a lift works, by shape: { quads: 1, calves: 0.5, ... }, each as strong as its strongest part. */
function worked(id) {
  if (!levels.has(id)) {
    const out = {};
    if (LIFTS[id]) for (const [part, s] of Object.entries(shades(id))) { const m = SHAPE[PARTS[part].muscle] ?? PARTS[part].muscle; out[m] = Math.max(out[m] ?? 0, s); }
    levels.set(id, out);
  }
  return levels.get(id);
}
const share = (id, name) => (id ? worked(id)[name] ?? 1 : 1);
/** The muscles that help or hold still on this lift, for the hue to show faintly: none while the greens are on. */
export const helpers = (id) => (hue ? Object.entries(worked(id)).filter(([, s]) => s < 1).map(([m]) => m) : []);
/** Whose load a helper follows: the muscle the lift is for, so it deepens and fades with it. */
export const follows = (id, name) => (hue && share(id, name) < 1 ? Object.keys(worked(id)).find((m) => worked(id)[m] === 1) ?? name : name);
/** How strongly the work layer shows for a load of 0..1: a helper never as deep as the muscle the lift is for. */
export const deep = (load, id, name) => { const g = Math.min(Math.max(load, 0), 1); return hue ? g * FULL * share(id, name) : g; };
