/**
 * The day's muscles on the lifter himself: standing easy, seen from the front and the back, every part he will work lit in one hue
 * and deeper the more of the day it gets. For the start screen, as a picture or live. Red and green stay out: they mean form.
 *   const levels = dayLevels([['db-bench', 3], ['curl', 2]], LIFTS)     LIFTS: strength/muscle-parts (each lift's `shades`), given in
 *   const map = makeBodyMap(canvas, body, { width, height, levels });   map.draw(turn)   turn: degrees, 0 his front, 180 his back
 */
import * as T from '../../src/lifter3d/vendor/three.js';
import { COLOR, BASE, makeBody } from '../../src/lifter3d/lifter.ts';
import { LOOKS } from '../../src/lifter3d/looks.ts';
import { makeLights } from '../../src/lifter3d/light.ts';
import { solve, SIDES } from '../../src/lifter3d/rig.ts';
import { standing, hinged } from '../../src/lifter3d/lifts/family-arms.ts';
import { FILM } from '../../src/lifter3d/outfits.ts';

/** The one hue of a working muscle, and a man toned down so it reads. Change the hue here, or hand another in. */
export const MAP = { hue: 0x9a6cff, skin: 0x747a8a, cloth: 0x303850, band: 0x39415a, hair: 0x14161d, shoe: 0x7c8499, floor: 0.1 };

/**
 * How much of the day each part gets, 0..1 of the part that gets most. A set counts whole for what does the lift, half for what helps
 * (muscle-parts' own shades); what only braces keeps a trace. day: [[lift id, sets], ..].
 */
export function dayLevels(day, lifts, trace = 0.06) {
  const got: Loose = {}; for (const [id, sets] of day) for (const [part, shade] of Object.entries<number>(lifts[id]?.shades ?? {})) got[part] = (got[part] ?? 0) + (shade >= 0.5 ? sets * shade : 0);
  const most = Math.max(...Object.values(got), 1e-9); return Object.fromEntries(Object.entries(got).map(([p, v]) => [p, v ? v / most : trace]));
}

/** Standing easy: weight on both feet, arms hanging, hands loose. */
function easy(rig) {
  const body = standing({ feet: 0.118, toes: 12, knee: 5, lean: 0.4 }), arms: Loose = {};
  for (const s of SIDES) arms[s] = hinged(s, { ahead: 1, wide: 9, out: 30 }, 13, 62, { curl: 0.38, even: 0 });
  return solve(rig, { ...body, arms });
}

/** The map in a canvas with a clear background. hue: any color; tall: metres that fill the height; quality 'own' bends the skin without a graphics card. files: from loadMan(), the film man in his own colors. */
export function makeBodyMap(canvas, body, { width, height, levels, hue = MAP.hue, tall = 1.82, ratio = 1, bend = 'own', keep = true, files = null }: { width?: any; height?: any; levels?: any; hue?: any; tall?: number; ratio?: number; bend?: string; keep?: boolean; files?: any } = {}) {
  const L = LOOKS.studio; Object.assign(COLOR, BASE, { skin: MAP.skin, cloth: MAP.cloth, band: MAP.band, hair: MAP.hair, shoe: MAP.shoe });
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: keep }); r.setPixelRatio(ratio); r.setSize(width, height, false); r.setClearColor(0, 0); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), him = makeBody(body, { bend }), up = new T.Vector3(0, 1, 0); scene.add(him.group);
  // he looks down -x: the lamp and the camera stand there, and the two go round him
  const { all } = makeLights(r, scene, { ...L, key: { color: 0xffffff, power: 2.5, at: [-2.6, 3.2, 1.5] }, rims: [{ color: 0xaebcff, power: 2.6, at: [2.2, 2.2, 2.6] }, { color: 0xaebcff, power: 2.2, at: [2.2, 1.6, -2.6] }], sky: { above: 0xd8dcea, below: 0x4a4f60, power: 0.95 }, front: 0 });
  const man = files?.make(files, him, body, { lamps: all }); if (man) { him.wear(FILM); scene.add(man.group); }
  him.tint(hue); him.load.value = 1; const rest = easy(body.rig);
  // the parts carry the day's own names (muscles.ts), so each just gets its level; the tint is worked out as he is posed
  const light = (want) => { him.work(Object.keys(want).filter((p) => want[p] > 0)); him.tense(want); him.pose(rest); man?.pose(); };
  light(levels);
  const cam = new T.PerspectiveCamera(11, width / height, 0.5, 40), far = tall / 2 / Math.tan((5.5 * Math.PI) / 180); cam.position.set(-far, 0.93, 0); cam.lookAt(0, 0.868, 0); const goes = [cam, ...all.filter((l) => l.target).flatMap((l) => [l, l.target])].map((o) => [o, o.position.clone()]);
  return { renderer: r, light, draw: (turn = 0) => { for (const [o, from] of goes) o.position.copy(from).applyAxisAngle(up, (-turn * Math.PI) / 180); cam.lookAt(0, 0.868, 0); man?.look(cam, height * ratio); r.render(scene, cam); } };
}
