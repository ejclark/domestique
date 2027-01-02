/**
 * What color his skin really comes out as, measured on the drawn picture: "is he one man in one skin?" (Eric, Dec 27; ADR 0096). Runs in a
 * page: skins(ids) answers numbers, wrong(result) says in words what a stranger would see. The browser check in tools/e2e/one-skin.mjs asks
 * it for a few lifts on every change; for all of them:
 *   node tools/look/ask.mjs run tools/lifter3d/film.mjs "{out}/a.png" "/tools/lifter3d/swing.html?lift=curl" "import('/tools/lifter3d/skin-page.js').then((m)=>m.skins(m.EVERY))" 0 0 24 480 480
 */
import { HemisphereLight } from '/src/lifter3d/vendor/three.js';
import { makeStage } from '/src/lifter3d/stage.js';
import { fit } from '/src/lifter3d/views.js';
import { camera } from '/src/lifter3d/swing.js';
import { SPOTS, PLAIN } from '/src/lifter3d/spots.js';
import { loadBody } from '/src/lifter3d/body.js';
import { liftFor } from '/src/lifter3d/lift.js';

export const EVERY = Object.keys(SPOTS);
/** Differences in color, as the eye counts them (CIELAB, 1 is just seen side by side). load: at rest against the hardest moment; parts: face, arms, chest and legs in even light; views: one lift's picture against the others. card: percent of the picture, his laptop's against ours. */
export const MOST = { load: 2, spots: 5, parts: 6, views: 9.8, card: 0.05 };

const SIZE = 420, PARTS = { face: [255, 0, 0], arms: [0, 255, 0], trunk: [0, 0, 255], legs: [255, 255, 0] };
const lab = (r, g, b) => {
  const [x, y, z] = [r, g, b].map((v) => { const u = v / 255; return u > 0.04045 ? ((u + 0.055) / 1.055) ** 2.4 : u / 12.92; }).reduce(([X, Y, Z], v, i) => [X + v * [0.4124, 0.3576, 0.1805][i], Y + v * [0.2126, 0.7152, 0.0722][i], Z + v * [0.0193, 0.1192, 0.9505][i]], [0, 0, 0]);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), [a, c, d] = [f(x / 0.95047), f(y), f(z / 1.08883)]; return [116 * c - 16, 500 * (a - c), 200 * (c - d)];
};
const mid = (list) => { const l = [...list].sort((a, b) => a - b); return l[l.length >> 1] ?? NaN; }, share = (list, s) => [...list].sort((a, b) => a - b)[Math.floor(list.length * s)] ?? NaN;
const middle = (labs) => [0, 1, 2].map((i) => mid(labs.map((l) => l[i]))), apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/** One lift: his skin's middle color in the room's own light, by part in even light, and how far a hard rep moves it. beside: only the first of these, for a check that looks closely at other lifts and holds them to this one. plant: a fault put in before each picture (tools/e2e/one-skin-plants.mjs). */
async function skinOf(id, body, beside = false, plant = null) {
  const gl = document.createElement('canvas'), stage = makeStage(gl, body, { width: SIZE, height: SIZE, quality: 'draft' }); stage.set({ bells: 'fixed', lb: 8 });
  const lift = await liftFor(id, body, stage, 'fixed', { even: true }), sec = lift.when.far, solved = lift.solved(sec), cam = fit(camera({ at: [0, 0.8, 0], tall: 2, ...(SPOTS[id] ?? PLAIN).main }), lift.keep(), 1, [0.04, 0.04, 0.05, 0.05]);
  const flat = document.createElement('canvas'); flat.width = flat.height = SIZE; const x = flat.getContext('2d', { willReadFrequently: true });
  const shot = (load) => { plant?.(stage, id, load); stage.draw(solved, cam, { load, held: lift.held }); x.drawImage(gl, 0, 0, SIZE, SIZE); return x.getImageData(0, 0, SIZE, SIZE).data; };
  const lit = shot(1);
  // even light from everywhere: what is left is the color of his skin itself
  for (const l of stage.lights) l.visible = false; stage.scene.add(new HemisphereLight(0xffffff, 0xffffff, 3));
  const rest = beside ? null : shot(0), hard = beside ? null : shot(1);
  // the same picture once more, with each part of his bare skin in a color of its own: which dot is what. Hair, brows, eyes and lips are not skin here.
  const m = stage.lifter.material, own = m.onBeforeCompile; m.toneMapped = false; m.customProgramCacheKey = () => 'parts'; m.needsUpdate = true;
  m.onBeforeCompile = (sh, r) => { own(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = worn > 0.01 || at.y < 0.12 ? vec3(0.0) : at.y > 1.56 && at.y < 1.6 && rn.z > 0.1 && at.x > 0.028 && at.x < 0.06 ? vec3(1.0, 0.0, 0.0) : at.y > 1.5 ? vec3(0.0) : at.x > 0.25 ? vec3(0.0, 1.0, 0.0) : at.y > 1.0 && at.x < 0.19 ? vec3(0.0, 0.0, 1.0) : at.y < 0.8 ? vec3(1.0, 1.0, 0.0) : vec3(0.0);\n#include <opaque_fragment>`); };
  const which = shot(1), by = Object.fromEntries(Object.keys(PARTS).map((k) => [k, []])), all = [], moved = [];
  for (let i = 0; i < which.length; i += 4) for (const [k, c] of Object.entries(PARTS)) if (c.every((v, n) => Math.abs(which[i + n] - v) < 40)) { const at = (d) => lab(d[i], d[i + 1], d[i + 2]); all.push(at(lit)); if (beside) continue; const a = at(rest); by[k].push(a); moved.push(apart(a, at(hard))); }
  stage.renderer.dispose(); stage.renderer.forceContextLoss?.();
  if (beside) return { id, lit: middle(all) };
  return { id, dots: all.length, lit: middle(all), parts: Object.fromEntries(Object.entries(by).filter(([, l]) => l.length > 60).map(([k, l]) => [k, middle(l)])), load: mid(moved), spots: share(moved, 0.95) };
}
/**
 * Is what he sees what we check? His laptop's graphics card bends the skin itself; our pictures and films bend it in the page (stage.js QUALITY).
 * The share of the picture that differs between the two, in percent: a card that turned the swelling twice put a hard ring behind every bent knee,
 * and no picture of ours showed it (Dec 27).
 */
export async function onCard(id, body) {
  const draw = async (quality) => { const gl = document.createElement('canvas'), stage = makeStage(gl, body, { width: SIZE, height: SIZE, quality, ratio: 1, keep: true }); stage.set({ bells: 'fixed', lb: 8 }); const lift = await liftFor(id, body, stage, 'fixed', { even: true }), sec = lift.when.far; stage.draw(lift.solved(sec), fit(camera({ at: [0, 0.8, 0], tall: 2, ...(SPOTS[id] ?? PLAIN).main }), lift.keep(), 1, [0.04, 0.04, 0.05, 0.05]), { load: 1, held: lift.held }); const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d'); x.drawImage(gl, 0, 0, SIZE, SIZE); stage.renderer.dispose(); stage.renderer.forceContextLoss?.(); return x.getImageData(0, 0, SIZE, SIZE).data; };
  const a = await draw('film'), b = await draw('laptop'); let off = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 24) off += 1; return off / (SIZE * SIZE) * 100;
}
/** beside: lifts somebody else looks at closely, here only for his usual skin. */
export async function skins(ids, beside = [], plant = null) { const body = await loadBody(), out = [], by = []; for (const id of ids) out.push({ ...await skinOf(id, body, false, plant), card: await onCard(id, body) }); for (const id of beside) by.push(await skinOf(id, body, true, plant)); return { lifts: out, beside: by, wrong: wrong(out, by) }; }
/** What is wrong with these lifts, in words: [] when he is one man in one skin. His usual skin is the middle of all of them, those beside too, so two halves of a list refuse together what the whole list would. */
export function wrong(lifts, beside = []) {
  const say = lifts.filter((l) => l.card > MOST.card).map((l) => `${l.id}: a graphics card draws ${l.card.toFixed(1)}% of the picture otherwise than our checks`), usual = [0, 1, 2].map((i) => mid([...lifts, ...beside].map((l) => l.lit[i])));
  for (const l of lifts) {
    if (!(l.dots > 1500)) say.push(`${l.id}: too little of his skin in the picture to tell (${l.dots} dots)`);
    if (!(l.load <= MOST.load && l.spots <= MOST.spots)) say.push(`${l.id}: his skin changes color with the work, by ${l.load.toFixed(1)}, in places ${l.spots.toFixed(1)}`);
    const p = Object.entries(l.parts); for (const [a, x] of p) for (const [b, y] of p) if (a < b && !(apart(x, y) <= MOST.parts)) say.push(`${l.id}: ${a} and ${b} are ${apart(x, y).toFixed(1)} apart`);
    if (!(apart(l.lit, usual) <= MOST.views)) say.push(`${l.id}: he is ${apart(l.lit, usual).toFixed(1)} off his usual skin, ${l.lit[0] > usual[0] ? 'paler' : 'darker'}`);
  }
  return say;
}
