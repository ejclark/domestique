/**
 * Getting into a lift, drawn: him, his dumbbells and the chalk on the floor, seen square from the side through a long lens, so that what lines up in the picture
 * lines up in the room. The film (tools/lifter3d/way-in.html) and the lesson in the app (../../strength/position-ui.js) draw with this. Needs three.js.
 */
import { makeStage, fit } from '../stage.js';
import { MAN_MS, coming, filmed } from '../who.js';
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
import { lieBack } from './lie-back.js';
import { smooth, mix, add, mul } from '../maths.js';
import { wayTo } from './two-sides.js';
import { DIAL, SLOTS, stackFor } from '../dial-stack.js';

const VIEWS = { side: { way: [0, 0.14, 1], fov: 7 }, three: { way: [-0.72, 0.3, 0.8], fov: 26 }, front: { way: [-1, 0.16, 0.0001], fov: 14 } };

/** The lifts whose way in is made. bench: as stage.set takes it; views: where the camera may stand, the first one square from his side; bells: dumbbells wait beside him; lies: what the lift itself uses and this lesson doesn't, on the floor in chalk all the way through, clear of his hands and feet; ahead: 'x' when he faces along the bench and not across it; looks: what the camera has to keep in the picture. */
export const WAYS = {
  'split-squat': { make: kneelIn, bench: false, bells: true, views: VIEWS, looks: (way) => way.steps.map((s) => way.at(mix(s.from, s.to, 0.5))) },
  'db-hip-thrust': { make: slideIn, bench: { incline: 0, seat: 0 }, bells: false, lies: [{ at: [0.95, SLOTS[0].r, 0.21], axis: [0, 0, 1] }], views: { side: { way: [1, 0.16, 0.0001], fov: 9 }, three: { way: [0.8, 0.35, 0.72], fov: 24 } }, looks: (way) => way.names.flatMap((n) => [way.moment(n, 0.5), way.moment(n, 1)]) },
  'db-bench': { make: lieBack, bench: { incline: 0, seat: 0 }, bells: true, ahead: 'x', views: { side: VIEWS.side, three: { way: [-0.6, 0.3, 0.8], fov: 24 } }, looks: (way) => way.steps.map((s) => way.at(mix(s.from, s.to, 0.5))) },
};

/**
 * A dumbbell that lies there and is not in use yet: its outline in chalk, seen from beside it. at: the middle of its handle, axis: along it, ink: 0..1.
 * As many plates as the real one has, so that nothing changes its size when it turns to iron.
 */
export function outline({ at, axis }, ink, lb) {
  const out = SLOTS.filter((_, i) => stackFor(lb).on[i]), far = Math.max(DIAL.clear + 0.02, ...out.map((s) => s.at + s.thick)), near = out.length ? out[0].at : DIAL.clear, r = out[0]?.r ?? 0.05, p = (x, y) => add(at, add(mul(axis, x), [0, y, 0]));
  const run = (list, wide) => { const pts = list.slice(1).flatMap((b, i) => { const a = list[i], n = 10; return Array.from({ length: n + (i === list.length - 2) }, (_, j) => a.map((v, k) => mix(v, b[k], j / n))); }); return { pts, wide: () => wide, ink: () => ink, tone: TONE }; };
  const plates = (s) => run([p(s * near, r), p(s * far, r), p(s * far, -r), p(s * near, -r), p(s * near, r)], 0.013), knob = (s) => run([p(s * far, 0.02), p(s * DIAL.half, 0.02), p(s * DIAL.half, -0.02), p(s * far, -0.02)], 0.009);
  return [plates(-1), plates(1), knob(-1), knob(1), run([p(-near, 0.016), p(near, 0.016)], 0.009), run([p(-near, -0.016), p(near, -0.016)], 0.009)];
}
/** Lets a thing be anything between not there and solid. Its own materials, copied once: the same steel is on other things. */
function faded(g) {
  const all = []; g.traverse((x) => { if (x.isMesh) { x.material = Array.isArray(x.material) ? x.material.map((m) => m.clone()) : x.material.clone(); all.push([x, x.castShadow, [x.material].flat().map((m) => [m, m.transparent, m.opacity])]); } }); let was = 1;
  return (v) => { g.visible = v > 0.01; if (v === was) return; was = v; for (const [x, cast, list] of all) { x.castShadow = cast && v > 0.5; for (const [m, clear, o] of list) { m.transparent = clear || v < 1; m.opacity = o * v; m.needsUpdate = true; } } };
}
/** A lift's first mark from the side and its first from the front, and no other. */
const only = (marks) => (marks?.side ? { side: marks.side.slice(0, 1), front: marks.front?.slice(0, 1) } : null);

/**
 * @param {HTMLCanvasElement} canvas @param {string} id a lift of WAYS @param {{width: number, height: number, quality?: string, ratio?: number, lb?: number, view?: string, room?: number[], marks?: HTMLCanvasElement, font?: string, outfit?: string, man?: boolean, size?: string, wait?: number}} o
 *   room: what to leave free round him, shares of the picture [left, right, under, over]; marks: a canvas over his, for the few words beside a chalk mark; font: theirs
 */
export async function makeWay(canvas, id, { width, height, quality = 'laptop', ratio, lb = 25, view = 'side', room = [0.06, 0.06, 0.13, 0.05], marks: top = null, font = 'system-ui, sans-serif', outfit = 'plain', man = filmed(), size = quality, wait = MAN_MS }) {
  const his = coming(man, size);
  const body = await loadBody(), lift = (await loadLifts([id]))[id], stage = makeStage(canvas, body, { width, height, quality, outfit, ...(ratio && { ratio }) }), chalk = makeChalk(stage.scene);
  const { make, bench, bells: waits, lies = [], ahead = bench ? 'z' : 'x', views, looks } = WAYS[id], way = make(body, lift), step = Object.fromEntries((way.steps ?? []).map((s) => [s.id, s]));
  const files = await his(wait); if (files) stage.be(files);
  stage.set({ bells: 'dial', lb, bench }); stage.lifter.work([]);
  const gear = makeGear(stage, { id: 'way-in', muscles: [], gear: [...(waits ? ['L', 'R'].map((d) => ({ kind: 'bell', at: (s) => s.bells[d] })) : []), { kind: 'toes' }] });
  // everywhere he and the weights go on the way, so the camera never has to move
  const about = (p, fore, aft, y = p[1]) => (ahead === 'z' ? [[p[0], y, p[2] - fore], [p[0], y, p[2] + aft], [p[0], y, p[2] + fore]] : [[p[0] - fore, y, p[2]], [p[0] + aft, y, p[2]]]); // the way he faces, his feet and head reach further
  const keep = looks(way).flatMap(({ solved: { joints: j }, bells }) => [...about(j.crown, 0.08, 0.12), ...['L', 'R'].flatMap((d) => [j[d].knee, j[d].elbow, ...about(j[d].ankle, 0.21, 0.13, 0), ...(bells ? edges({ kind: 'bell', r: 0.103, size: 1.4 }, bells[d]) : [])])]);
  const mid = [0, 1, 2].map((a) => (Math.min(...keep.map((p) => p[a])) + Math.max(...keep.map((p) => p[a]))) / 2), from = views[view];
  const aim = (to, w, h, r) => fit({ from: mid.map((m, i) => m + to[i] * 9), to: [...mid], fov: from.fov }, keep, w / h, r), STOPS = 12;
  let cam, home, round = null; const seat = (w, h, r) => { cam = home = aim(from.way, w, h, r); round = null; }; seat(width, height, room);
  /** The camera on its way from his side to the front of him (two-sides.js): he is as well in the picture at every stop of it, and it goes evenly between them. */
  const lookFrom = (turn) => {
    if (!turn) return home; round ??= Array.from({ length: STOPS + 1 }, (_, i) => (i ? aim(wayTo(i / STOPS, from.way[1]), W, H, share) : home));
    const n = Math.min(STOPS - 1, Math.floor(turn * STOPS)), u = turn * STOPS - n, [a, b] = [round[n], round[n + 1]]; return { ...a, from: a.from.map((v, i) => mix(v, b.from[i], u)), to: a.to.map((v, i) => mix(v, b.to[i], u)) };
  };
  // the chalk: a line beside him from the tip of the front shoe to the ball of the back foot, with a tick at each end
  const { L, R } = way.kneel?.joints ?? {}, marks = L ? { front: L.ankle[0] - 0.205, back: R.ankle[0] - 0.02, side: L.ankle[2] } : null, z = (marks?.side ?? 0) + 0.13, on = (x, off = 0) => [x, 0.004, z + off];
  let left = 1; // how much of it is there: it is never gone from one picture to the next
  const line = (a, b, show) => ({ pts: Array.from({ length: 25 }, (_, i) => a.map((v, k) => mix(v, b[k], (i / 24) * show))), wide: () => 0.02, ink: () => left, tone: TONE });
  /** The marks as far as they are drawn, sec seconds after they began: a tick, the line, the other tick. */
  const step3 = (sec) => !marks || left < 0.02 ? [] : [[on(marks.front, -0.1), on(marks.front, 0.1), smooth(0, 0.2, sec)], [on(marks.front), on(marks.back), smooth(0.1, 0.85, sec)], [on(marks.back, -0.1), on(marks.back, 0.1), smooth(0.8, 0.95, sec)]].filter(([, , show]) => show > 0.02).map((l) => line(...l));
  // what is drawn beside him in the rep itself (../drawn.js), the same marks as in a workout: only the first of them, since he goes down once and stays
  const bare = perform(lift, body, { brace: false }), kept = new Map(), good = (k) => { if (!kept.has(k)) kept.set(k, bare.by(k)); return kept.get(k); };
  const hand = makeHand(id, { good, speed: () => 1, at: (name, k) => { const [d, j] = name.split('.'), { joints } = good(k); return [...(j ? joints[d][j] : joints[d])]; } }, only(MARKS[id]));
  let W = width, H = height, share = room, lit = false;
  /** The words over the picture, or none. */
  const said = (say) => {
    if (!top || (!say && !lit)) return; const dots = Math.min(globalThis.devicePixelRatio || 1, 2), x = top.getContext('2d'); top.width = Math.round(W * dots); top.height = Math.round(H * dots); lit = Boolean(say);
    if (say) { x.setTransform(dots, 0, 0, dots, 0, 0); drawSaid(x, W, H, stage.project, { ...say, font, mirrored: turned }); }
  };
  const bellsOf = gear.list.filter((x) => x.g.kind === 'bell').map((x) => faded(x.m.g)); // once: every one of them is loaded by now
  /** The weights that are not in use yet: the nearer one plain, the farther one fainter behind it. */
  const ghosts = (ink) => (ink < 0.02 ? [] : [...(waits && way.rest ? [[way.rest.R, 0.4], [way.rest.L, 0.95]] : lies.map((b) => [b, 0.95]))].flatMap(([b, all]) => outline(b, ink * all, lb)));
  let turned = false, deep = 0, last = null;
  return {
    way, stage, marks, step,
    /** @param {object} m way.at() or a lesson's at() @param {{chalked?: number, empty?: boolean, mirrored?: boolean}} [o] chalked: seconds since the chalk began; empty: no dumbbells anywhere; mirrored: the other foot in front; rep: he is in the rep, going down, and what is drawn beside him there stands in place of the line on the floor; by: ms since the last picture; line: false: the line on the floor has done its work, and goes */
    put(m, o = {}) {
      const { chalked = 0, empty = false, mirrored = false, rep = false, by = 0, line: line_ = true } = o, solid = m.solid ?? (empty ? 0 : 1); last = [m, o];
      const solved = { ...m.solved, bells: m.bells }; turned = mirrored; stage.mirrored(mirrored);
      cam = lookFrom(m.sides?.turn ?? 0);
      if (hand && rep && !m.sides && (m.k ?? 0) < deep - 0.3) hand.clear(); if (rep) deep = m.k ?? 0; // gone back to the top: drawn afresh
      left = Math.min(1, Math.max(0, left + (rep || !line_ ? -by : by) / 400)); // one mark at a time, and each is wiped, not cut
      const pen = hand?.at({ k: rep ? m.k ?? 0 : deep, back: m.sides?.back ?? false, by, on: rep && (m.sides?.chalk ?? true), front: (m.sides?.turn ?? 0) > 0.5 }) ?? null; if (!rep && !pen?.strokes.length) deep = 0;
      for (const f of bellsOf) f(solid);
      gear.put(solved, m.k ?? 0); chalk.draw([...ghosts(1 - solid), ...step3(chalked), ...(pen?.strokes ?? [])], cam.from); stage.draw(solved, cam, { held: false }); const words = pen?.say?.show > 0.01 ? pen.say : null; said(words && way.rest && solid < 1 ? { ...words, at: [words.at[0], 0, way.rest.L.at[2] + 0.07] } : words); // under the weights that lie there, not on them
    },
    /** The picture that is up now, on a canvas of its own, words and all: what comes next is seen through it (position-ui.js). */
    keep(into) {
      if (!last) return false; this.put(last[0], { ...last[1], by: 0 }); into.width = canvas.width; into.height = canvas.height; const x = into.getContext('2d');
      x.drawImage(canvas, 0, 0); if (top && lit) x.drawImage(top, 0, 0, into.width, into.height); hand?.clear(); deep = 0; return true;
    },
    size(w, h, r = room) { W = w; H = h; share = r; stage.size(w, h); seat(w, h, r); },
    stop() { stage.renderer.dispose(); stage.renderer.forceContextLoss?.(); },
  };
}
