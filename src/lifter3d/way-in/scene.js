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
import { makeHand, MARKS, TONE } from '../drawn.js';
import { drawSaid } from '../tour-marks.js';
import { perform } from '../lifts/move.js';
import { kneelIn } from './split-squat.js';
import { slideIn } from './hip-thrust.js';
import { smooth, mix } from '../maths.js';

const VIEWS = { side: { way: [0, 0.14, 1], fov: 7 }, three: { way: [-0.72, 0.3, 0.8], fov: 26 }, front: { way: [-1, 0.16, 0.0001], fov: 14 } };

/** The lifts whose way in is made. bench: as stage.set takes it; views: where the camera may stand, the first one square from his side; bells: dumbbells wait beside him; looks: what the camera has to keep in the picture. */
export const WAYS = {
  'split-squat': { make: kneelIn, bench: false, bells: true, views: VIEWS, looks: (way) => way.steps.map((s) => way.at(mix(s.from, s.to, 0.5))) },
  'db-hip-thrust': { make: slideIn, bench: { incline: 0, seat: 0 }, bells: false, views: { side: { way: [1, 0.16, 0.0001], fov: 9 }, three: { way: [0.8, 0.35, 0.72], fov: 24 } }, looks: (way) => way.names.flatMap((n) => [way.moment(n, 0.5), way.moment(n, 1)]) },
};

/** A lift's first mark from the side, and no other. */
const only = (marks) => (marks?.side ? { side: marks.side.slice(0, 1) } : null);

/**
 * @param {HTMLCanvasElement} canvas @param {string} id a lift of WAYS @param {{width: number, height: number, quality?: string, ratio?: number, lb?: number, view?: string, room?: number[], marks?: HTMLCanvasElement, font?: string}} o
 *   room: what to leave free round him, shares of the picture [left, right, under, over]; marks: a canvas over his, for the few words beside a chalk mark; font: theirs
 */
export async function makeWay(canvas, id, { width, height, quality = 'laptop', ratio, lb = 25, view = 'side', room = [0.06, 0.06, 0.13, 0.05], marks: top = null, font = 'system-ui, sans-serif' }) {
  const body = await loadBody(), lift = (await loadLifts([id]))[id], stage = makeStage(canvas, body, { width, height, quality, ...(ratio && { ratio }) }), chalk = makeChalk(stage.scene);
  const { make, bench, bells: waits, views, looks } = WAYS[id], way = make(body, lift), step = Object.fromEntries((way.steps ?? []).map((s) => [s.id, s]));
  stage.set({ bells: 'dial', lb, bench }); stage.lifter.work([]);
  const gear = makeGear(stage, { id: 'way-in', muscles: [], gear: [...(waits ? ['L', 'R'].map((d) => ({ kind: 'bell', at: (s) => s.bells[d] })) : []), { kind: 'toes' }] });
  // everywhere he and the weights go on the way, so the camera never has to move
  const about = (p, fore, aft, y = p[1]) => (bench ? [[p[0], y, p[2] - fore], [p[0], y, p[2] + aft], [p[0], y, p[2] + fore]] : [[p[0] - fore, y, p[2]], [p[0] + aft, y, p[2]]]); // across the bench he faces along z
  const keep = looks(way).flatMap(({ solved: { joints: j }, bells }) => [...about(j.crown, 0.08, 0.12), ...['L', 'R'].flatMap((d) => [j[d].knee, j[d].elbow, ...about(j[d].ankle, 0.21, 0.13, 0), ...(bells ? edges({ kind: 'bell', r: 0.103, size: 1.4 }, bells[d]) : [])])]);
  const mid = [0, 1, 2].map((a) => (Math.min(...keep.map((p) => p[a])) + Math.max(...keep.map((p) => p[a]))) / 2), from = views[view];
  let cam; const seat = (w, h, r) => { cam = fit({ from: mid.map((m, i) => m + from.way[i] * 9), to: mid, fov: from.fov }, keep, w / h, r); }; seat(width, height, room);
  // the chalk: a line beside him from the tip of the front shoe to the ball of the back foot, with a tick at each end
  const { L, R } = way.kneel?.joints ?? {}, marks = L ? { front: L.ankle[0] - 0.205, back: R.ankle[0] - 0.02, side: L.ankle[2] } : null, z = (marks?.side ?? 0) + 0.13, on = (x, off = 0) => [x, 0.004, z + off];
  const line = (a, b, show) => ({ pts: Array.from({ length: 25 }, (_, i) => a.map((v, k) => mix(v, b[k], (i / 24) * show))), wide: () => 0.02, ink: () => 1, tone: TONE });
  /** The marks as far as they are drawn, sec seconds after they began: a tick, the line, the other tick. */
  const step3 = (sec) => !marks ? [] : [[on(marks.front, -0.1), on(marks.front, 0.1), smooth(0, 0.2, sec)], [on(marks.front), on(marks.back), smooth(0.1, 0.85, sec)], [on(marks.back, -0.1), on(marks.back, 0.1), smooth(0.8, 0.95, sec)]].filter(([, , show]) => show > 0.02).map((l) => line(...l));
  // what is drawn beside him in the rep itself (../drawn.js), the same marks as in a workout: only the first of them, since he goes down once and stays
  const bare = perform(lift, body, { brace: false }), kept = new Map(), good = (k) => { if (!kept.has(k)) kept.set(k, bare.by(k)); return kept.get(k); };
  const hand = makeHand(id, { good, speed: () => 1, at: (name, k) => { const [d, j] = name.split('.'), { joints } = good(k); return [...(j ? joints[d][j] : joints[d])]; } }, only(MARKS[id]));
  let W = width, H = height, lit = false;
  /** The words over the picture, or none. */
  const said = (say) => {
    if (!top || (!say && !lit)) return; const dots = Math.min(globalThis.devicePixelRatio || 1, 2), x = top.getContext('2d'); top.width = Math.round(W * dots); top.height = Math.round(H * dots); lit = Boolean(say);
    if (say) { x.setTransform(dots, 0, 0, dots, 0, 0); drawSaid(x, W, H, stage.project, { ...say, font, mirrored: turned }); }
  };
  let turned = false, deep = 0;
  return {
    way, stage, marks, step,
    /** @param {object} m way.at() or a lesson's at() @param {{chalked?: number, empty?: boolean, mirrored?: boolean}} [o] chalked: seconds since the chalk began; empty: no dumbbells anywhere; mirrored: the other foot in front; rep: he is in the rep, going down, and what is drawn beside him there stands in place of the line on the floor; by: ms since the last picture */
    put(m, { chalked = 0, empty = false, mirrored = false, rep = false, by = 0 } = {}) {
      const solved = { ...m.solved, bells: m.bells }; turned = mirrored; stage.mirrored(mirrored);
      if (hand && (!rep || (m.k ?? 0) < deep - 0.3)) hand.clear(); deep = rep ? m.k ?? 0 : 0; // gone back to the top: drawn afresh
      const pen = hand && rep ? hand.at({ k: m.k ?? 0, back: false, by }) : null;
      for (const { g, m: made } of gear.list) if (g.kind === 'bell') made.g.visible = !empty;
      gear.put(solved, m.k ?? 0); chalk.draw(pen ? pen.strokes : step3(chalked), cam.from); stage.draw(solved, cam, { held: false }); said(pen?.say?.show > 0.01 ? pen.say : null);
    },
    size(w, h, r = room) { W = w; H = h; stage.size(w, h); seat(w, h, r); },
    stop() { stage.renderer.dispose(); stage.renderer.forceContextLoss?.(); },
  };
}
