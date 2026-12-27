/**
 * Getting into a lift, drawn: him, his dumbbells and the chalk on the floor, seen square from the side through a long lens, so that what lines up in the picture
 * lines up in the room. The film (tools/lifter3d/way-in.html) and the lesson in the app (../../strength/position-ui.js) draw with this. Needs three.js.
 */
import { makeStage, fit } from '../stage.js';
import { loadBody } from '../body.js';
import { loadLifts } from '../lifts/index.js';
import { makeGear } from '../lifts/gear.js';
import { edges } from '../lifts/where.js';
import { makeChalk } from '../chalk.js';
import { kneelIn } from './split-squat.js';
import { smooth, mix } from '../maths.js';

export const VIEWS = { side: { way: [0, 0.14, 1], fov: 7 }, three: { way: [-0.72, 0.3, 0.8], fov: 26 }, front: { way: [-1, 0.16, 0.0001], fov: 14 } };
const TONE = 0x9be9f6;

/** The lifts whose way in is made. */
export const WAYS = { 'split-squat': kneelIn };

/**
 * @param {HTMLCanvasElement} canvas @param {string} id a lift of WAYS @param {{width: number, height: number, quality?: string, ratio?: number, lb?: number, view?: string, room?: number[]}} o
 *   room: what to leave free round him, shares of the picture [left, right, under, over]
 */
export async function makeWay(canvas, id, { width, height, quality = 'laptop', ratio, lb = 25, view = 'side', room = [0.06, 0.06, 0.13, 0.05] }) {
  const body = await loadBody(), lift = (await loadLifts([id]))[id], stage = makeStage(canvas, body, { width, height, quality, ...(ratio && { ratio }) }), chalk = makeChalk(stage.scene);
  const way = WAYS[id](body, lift), step = Object.fromEntries(way.steps.map((s) => [s.id, s]));
  stage.set({ bells: 'dial', lb, bench: false }); stage.lifter.work([]);
  const gear = makeGear(stage, { id: 'way-in', muscles: [], gear: [{ kind: 'bell', at: (s) => s.bells.L }, { kind: 'bell', at: (s) => s.bells.R }, { kind: 'toes' }] });
  // everywhere he and the weights go on the way, so the camera never has to move
  const keep = way.steps.flatMap((s) => {
    const { solved: { joints: j }, bells } = way.at(mix(s.from, s.to, 0.5));
    return [[j.crown[0] - 0.08, j.crown[1], 0], [j.crown[0] + 0.12, j.crown[1], 0], ...['L', 'R'].flatMap((d) => { const a = j[d].ankle; return [j[d].knee, j[d].elbow, [a[0] - 0.21, 0, a[2]], [a[0] + 0.13, a[1], a[2]], ...edges({ kind: 'bell', r: 0.103, size: 1.4 }, bells[d])]; })];
  });
  const mid = [0, 1, 2].map((a) => (Math.min(...keep.map((p) => p[a])) + Math.max(...keep.map((p) => p[a]))) / 2), from = VIEWS[view];
  let cam; const seat = (w, h, r) => { cam = fit({ from: mid.map((m, i) => m + from.way[i] * 9), to: mid, fov: from.fov }, keep, w / h, r); }; seat(width, height, room);
  // the chalk: a line beside him from the tip of the front shoe to the ball of the back foot, with a tick at each end
  const { L, R } = way.kneel.joints, marks = { front: L.ankle[0] - 0.205, back: R.ankle[0] - 0.02, side: L.ankle[2] }, z = marks.side + 0.13, on = (x, off = 0) => [x, 0.004, z + off];
  const line = (a, b, show) => ({ pts: Array.from({ length: 25 }, (_, i) => a.map((v, k) => mix(v, b[k], (i / 24) * show))), wide: () => 0.02, ink: () => 1, tone: TONE });
  /** The marks as far as they are drawn, sec seconds after they began: a tick, the line, the other tick. */
  const step3 = (sec) => [[on(marks.front, -0.1), on(marks.front, 0.1), smooth(0, 0.2, sec)], [on(marks.front), on(marks.back), smooth(0.1, 0.85, sec)], [on(marks.back, -0.1), on(marks.back, 0.1), smooth(0.8, 0.95, sec)]].filter(([, , show]) => show > 0.02).map((l) => line(...l));
  return {
    way, stage, marks, step,
    /** @param {object} m way.at() or a lesson's at() @param {{chalked?: number, empty?: boolean, mirrored?: boolean}} [o] chalked: seconds since the chalk began; empty: no dumbbells anywhere; mirrored: the other foot in front */
    put(m, { chalked = 0, empty = false, mirrored = false } = {}) {
      const solved = { ...m.solved, bells: m.bells }; stage.mirrored(mirrored);
      for (const { g, m: made } of gear.list) if (g.kind === 'bell') made.g.visible = !empty;
      gear.put(solved, m.k ?? 0); chalk.draw(step3(chalked), cam.from); stage.draw(solved, cam, { held: false });
    },
    size(w, h, r = room) { stage.size(w, h); seat(w, h, r); },
    stop() { stage.renderer.dispose(); stage.renderer.forceContextLoss?.(); },
  };
}
