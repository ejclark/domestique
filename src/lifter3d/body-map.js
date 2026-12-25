/**
 * The day's muscles on the lifter himself: standing easy, seen from the front and the back, every part he will work lit in one hue
 * and deeper the more of the day it gets. For the start screen, as a picture or live. Red and green stay out: they mean form.
 *   const levels = dayLevels([['db-bench', 3], ['curl', 2]], LIFTS)     LIFTS: strength/muscle-parts (each lift's `shades`), given in
 *   const map = makeBodyMap(canvas, body, { width, height, levels });   map.draw(turn)   turn: degrees, 0 his front, 180 his back
 */
import * as T from './vendor/three.js';
import { COLOR, BASE, makeBody } from './lifter.js';
import { MUSCLES } from './muscles.js';
import { LOOKS } from './looks.js';
import { makeLights } from './light.js';
import { solve, SIDES } from './rig.js';
import { standing, hinged } from './lifts/family-arms.js';

/** The one hue of a working muscle, and a man toned down so it reads. Change the hue here, or hand another in. */
export const MAP = { hue: 0x9a6cff, skin: 0x747a8a, cloth: 0x303850, band: 0x39415a, hair: 0x14161d, shoe: 0x7c8499, floor: 0.1 };

/** Only the part of a shape between two heights, so one drawn shape can carry two or three parts. */
function between(edge, low, high) {
  const cut = (pts, keep, y) => pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length], a = keep(p[1]), b = keep(q[1]), on = [p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1] || 1), y]; return a && b ? [q] : a ? [on] : b ? [on, q] : []; });
  return cut(cut(edge, (y) => y >= low, low), (y) => y <= high, high);
}
const head = (muscle, view, i = 0, low = -1, high = 9) => () => { const h = MUSCLES[muscle]?.[view]?.[i]; return h ? [view, low < 0 && high > 8 ? h : { ...h, edge: between(h.edge, low, high) }] : null; };
/** Shapes that several parts share, from the top down: [muscle, view, which, [part, from height], ..]. The whole shape gets the least of them, and only what one has more is laid over its own height, so no seam shows between parts that work alike. */
const SHARED = [
  ['chest', 'front', 0, [['chest-upper', 1.34], ['chest-middle', 1.29], ['chest-lower', 0]]],
  ['back', 'back', 1, [['traps-upper', 1.396], ['traps-middle', 1.31], ['traps-lower', 0]]],
  ['glutes', 'back', 0, [['glute-upper', 0.89], ['glute-lower', 0]]],
];
const own = (view, edge, run) => () => [view, { edge, run }];
/** Which shapes on the body each part of strength/muscle-parts is. Parts too deep to see are left out. */
const PARTS = {
  'delt-front': [head('shoulders', 'front')], 'delt-side': [head('shoulders', 'back')], 'delt-rear': [head('rear-delts', 'back')],
  'biceps-short': [head('biceps', 'front')], 'triceps-long': [head('triceps', 'back', 0)], 'triceps-outer': [head('triceps', 'back', 1)],
  brachioradialis: [head('forearms', 'front')], grip: [own('back', [[0.366, 1.215], [0.405, 1.222], [0.452, 1.19], [0.49, 1.135], [0.474, 1.128], [0.43, 1.158], [0.385, 1.185]], [[0.37, 1.21], [0.485, 1.13]])],
  lats: [head('back', 'back', 0)],
  erectors: [own('back', [[0.012, 1.09], [0.04, 1.1], [0.058, 1.05], [0.062, 0.995], [0.04, 0.972], [0.012, 0.975]], [[0.035, 1.1], [0.035, 0.97]])],
  'abs-upper': [head('core', 'front', 0), head('core', 'front', 1)], 'abs-lower': [head('core', 'front', 2)], obliques: [head('core', 'front', 3)],
  'quad-front': [head('quads', 'front', 0)], 'quad-outer': [head('quads', 'front', 1)], 'quad-inner': [head('quads', 'front', 2)],
  adductors: [own('front', [[0.03, 0.862], [0.064, 0.85], [0.077, 0.81], [0.071, 0.775], [0.056, 0.755], [0.038, 0.775], [0.027, 0.815]], [[0.03, 0.87], [0.07, 0.7]])],
  'ham-outer-long': [head('hamstrings', 'back', 0)], 'ham-inner-round': [head('hamstrings', 'back', 1)], 'calf-outer': [head('calves', 'back', 0)], 'calf-inner': [head('calves', 'back', 1)],
};
/**
 * How much of the day each part gets, 0..1 of the part that gets most. A set counts whole for what does the lift, half for what helps
 * (muscle-parts' own shades); what only braces keeps a trace. day: [[lift id, sets], ..].
 */
export function dayLevels(day, lifts, trace = 0.06) {
  const got = {}; for (const [id, sets] of day) for (const [part, shade] of Object.entries(lifts[id]?.shades ?? {})) got[part] = (got[part] ?? 0) + (shade >= 0.5 ? sets * shade : 0);
  const most = Math.max(...Object.values(got), 1e-9); return Object.fromEntries(Object.entries(got).map(([p, v]) => [p, v ? v / most : trace]));
}

/** Standing easy: weight on both feet, arms hanging, hands loose. */
function easy(rig) {
  const body = standing({ feet: 0.118, toes: 12, knee: 5, lean: 0.4 }), arms = {};
  for (const s of SIDES) arms[s] = hinged(s, { ahead: 1, wide: 9, out: 30 }, 13, 62, { curl: 0.38, even: 0 });
  return solve(rig, { ...body, arms });
}

/** The map in a canvas with a clear background. hue: any color; tall: metres that fill the height; quality 'own' bends the skin without a graphics card. */
export function makeBodyMap(canvas, body, { width, height, levels, hue = MAP.hue, tall = 1.82, ratio = 1, bend = 'own', keep = true } = {}) {
  const L = LOOKS.studio; Object.assign(COLOR, BASE, { skin: MAP.skin, cloth: MAP.cloth, band: MAP.band, hair: MAP.hair, shoe: MAP.shoe, work: hue });
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: keep }); r.setPixelRatio(ratio); r.setSize(width, height, false); r.setClearColor(0, 0); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), him = makeBody(body, { bend }), turned = new T.Group(); turned.add(him.group); scene.add(turned);
  // he looks down -x: the lamp and the camera stand there, and he turns
  makeLights(r, scene, { ...L, key: { color: 0xffffff, power: 2.5, at: [-2.6, 3.2, 1.5] }, rims: [{ color: 0xaebcff, power: 2.6, at: [2.2, 2.2, 2.6] }, { color: 0xaebcff, power: 2.2, at: [2.2, 1.6, -2.6] }], sky: { above: 0xd8dcea, below: 0x4a4f60, power: 0.95 }, front: 0 });
  const light = (want) => {
    const names = {}, put = (id, made, level) => { if (!made || level <= 0) return; const [view, h] = made; Object.defineProperty(MUSCLES, `map ${id}`, { value: { [view]: [h] }, enumerable: false, configurable: true }); names[`map ${id}`] = level; };
    for (const [part, level] of Object.entries(want)) (PARTS[part] ?? []).forEach((make, i) => put(`${part} ${i}`, make(), level));
    for (const [muscle, view, i, bands] of SHARED) {
      const least = Math.min(...bands.map(([p]) => want[p] ?? 0)); put(`${muscle} all`, head(muscle, view, i)(), least);
      let top = 9, held = null; bands.forEach(([part, low], k) => { const more = (want[part] ?? 0) - least; held ??= top; if (bands[k + 1] && Math.abs((want[bands[k + 1][0]] ?? 0) - least - more) < 0.02) { top = low; return; } put(`${part} more`, head(muscle, view, i, low, held)(), more); top = low; held = null; });
    }
    him.work(names); him.load.value = 1;
  };
  light(levels); him.pose(easy(body.rig));
  const cam = new T.PerspectiveCamera(11, width / height, 0.5, 40), far = tall / 2 / Math.tan((5.5 * Math.PI) / 180); cam.position.set(-far, 0.93, 0); cam.lookAt(0, 0.868, 0);
  return { renderer: r, light, draw: (turn = 0) => { turned.rotation.y = (turn * Math.PI) / 180; r.render(scene, cam); } };
}
