/**
 * The way in, moving: a lift's Set up step cards ('setup-1' ... 'setup',
 * card.js setupCards) play as one loop, like the rep cards do. The figure
 * goes from step 1's pose through each step to the Start pose, about
 * 1.5 s a step with a short hold at each end, then starts again. Blind
 * beginners on the presses, the hip thrust, the leg curl and the triceps
 * all said the getting-in move (lie back as the knees drive the dumbbells
 * up; kick one to the shoulder) was the hardest thing to picture from
 * still cards (strength round 9).
 *
 * The keys: the Set up steps then Start (wayIn). A move whose Set up is a
 * single card with ghost: 'start' (the triceps press-up) gets a two-key
 * loop, Set up -> Start. No loop when a key is drawn from the front, when
 * the keys don't move, or when the Set up card says loop: false.
 *
 * Between two keys the pose is figure.js blend (the rep loop's
 * interpolation), with the nearer key's knee and elbow sides and flags.
 * What the lifter holds is each key's own hold (and, on a step, the
 * load its extra draws: dumbbells drawn in front of the thigh), carried
 * by its wrist: it keeps its place in the hand, turns the short way
 * round (its long axis), and changes shape from one key's drawing to the
 * next. So a dumbbell never floats free of the hand. A load one key
 * doesn't draw follows its wrist: the far hand's the whole way (a still
 * leaves it out because the thigh hides it), the near hand's to half way
 * and goes (set on a peg).
 *
 * Finish: the same loop backwards (Start -> ... -> step 1), the way out.
 * Pure: primitives as card.js draws them; technique-ui.js plays it.
 */
import { add, sub, lerp2, blend, joints, body } from './figure.js';
import { cardOf, isSetup, setupCards, poseOf, scaled, cardFrame, startLine, toSvg, esc, tempoLine, PIC } from './card.js';

/** Seconds a step takes (eased) and the hold at each end of the loop. */
export const STEP_S = 1.5;
export const END_HOLD = 0.6;

const sameView = (move, keys) => keys.every((k) => cardOf(move, k)?.view !== 'front');
const samePose = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The cards the way-in loop passes through, in order (the Set up steps,
 * then 'start'), or null when the move has none. A step whose pose is
 * the next key's is dropped (no still second in the loop).
 */
export function wayIn(move) {
  const set = move.cards.setup;
  if (!set || set.loop === false) return null;
  const steps = setupCards(move);
  let keys = steps.length >= 2 ? [...steps, 'start'] : set.ghost === 'start' ? ['setup', 'start'] : null;
  if (!keys || !sameView(move, keys)) return null;
  keys = keys.filter((k, i) => i === keys.length - 1 || !samePose(poseOf(move, k), poseOf(move, keys[i + 1])));
  return keys.length >= 2 ? keys : null;
}

/** Does tapping this card play the way-in loop (forward: a Set up card; back: the Finish card)? */
export function wayCard(move, id) {
  const keys = wayIn(move);
  if (!keys) return null;
  if (isSetup(id)) return 'in';
  return id === 'finish' && move.cards.finish ? 'out' : null;
}

/**
 * Where the loop is after seconds: 0 (the first key) .. n (Start, the
 * nth key after it). Holds END_HOLD at 0, eases each step over STEP_S
 * (stopping a moment on every key), holds END_HOLD at n, starts again.
 * back: the way out, n .. 0.
 */
export function wayPhase(n, seconds, { back = false } = {}) {
  const total = n * STEP_S + END_HOLD * 2;
  const s = ((seconds % total) + total) % total;
  const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  let at;
  if (s < END_HOLD) at = 0;
  else if (s < END_HOLD + n * STEP_S) {
    const x = (s - END_HOLD) / STEP_S;
    const i = Math.floor(x);
    at = i + ease(x - i);
  } else at = n;
  return back ? n - at : at;
}

/** Seconds into the loop where a key (0..n) starts moving on (the first key: the loop's start). */
export const wayLead = (i) => (i <= 0 ? 0 : END_HOLD + i * STEP_S);

/** The two keys a loop point sits between and how far along: { a, b, u, near }. */
function span(keys, at) {
  const n = keys.length - 1;
  const x = Math.min(Math.max(at, 0), n);
  const i = Math.min(Math.floor(x), n - 1);
  const u = x - i;
  return { a: keys[i], b: keys[i + 1], u, near: u < 0.5 ? keys[i] : keys[i + 1] };
}

/** Non-index tags on a point array (a hip's out / stand flags). */
const tags = (pt) => Object.fromEntries(Object.entries(pt ?? {}).filter(([k]) => Number.isNaN(Number(k))));

/**
 * A foot's angle (degrees) from a to b the short way round; half a turn
 * apart (sitting, toes forward, to lying, toes the other way) it turns
 * toes up, never down through the floor.
 */
export function footTurn(a, b, u) {
  let d = ((((b - a) % 360) + 540) % 360) - 180;
  if (u <= 0) return a;
  if (u >= 1) return b;
  if (Math.abs(d) === 180 && Math.sin(((a + d / 2) * Math.PI) / 180) > 0) d = -d;
  return a + d * u;
}

/** blend(a, b, u), keeping the nearer pose's knee and elbow sides, facing and flags (so u 0 and 1 are the keys exactly); feet turn the short way. */
export function tweenPose(a, b, u) {
  const near = u < 0.5 ? a : b;
  const p = u < 0.5 ? blend(a, b, u) : blend(b, a, 1 - u);
  for (const side of ['near', 'far']) p.legs[side].foot = footTurn(a.legs[side].foot, b.legs[side].foot, u);
  return { ...near, ...p, hip: Object.assign(p.hip, tags(near.hip)) };
}

/** The pose at a loop point (0..n over wayIn's keys). */
export function wayPose(move, at) {
  const { a, b, u } = span(wayIn(move), at);
  return tweenPose(poseOf(move, a), poseOf(move, b), u);
}

// ---- what the lifter holds, carried by the wrist -------------------------------

/** A mark that is the load itself, not a plan / fault / ghost mark, word or panel. */
const OFF = new Set(['ghost', 'cyan', 'lime', 'amber', 'rule']);
const isLoad = (p) => p.k !== 'text' && !OFF.has(p.c) && !OFF.has(p.stroke);

/** A key's load on its own joints: far (behind the far leg), near, and whether near is drawn over the near arm (a step's extra). */
export function loadOf(move, key, j) {
  const card = cardOf(move, key);
  const h = (card.hold ?? move.hold)(j, isSetup(key) ? 'setup' : key);
  const ext = isSetup(key) && card.extra ? card.extra(j).filter(isLoad) : [];
  return { far: h.far, near: [...h.near, ...ext], top: ext.length > 0 };
}

/** Every point of a primitive list. */
export function pointsOf(prims) {
  const out = [];
  for (const p of prims) {
    if (p.a) out.push(p.a, p.b);
    if (p.pts) out.push(...p.pts);
    if (p.at) out.push(p.at);
    if (p.k === 'rect') out.push([p.x, p.y]);
  }
  return out;
}

/** The primitives with every point moved by T (sizes kept). */
function mapPoints(prims, T) {
  return prims.map((p) => {
    const q = { ...p };
    if (p.a) { q.a = T(p.a); q.b = T(p.b); }
    if (p.pts) q.pts = p.pts.map(T);
    if (p.at) q.at = T(p.at);
    if (p.k === 'rect') [q.x, q.y] = T([p.x, p.y]);
    return q;
  });
}

const rot = (v, th) => [v[0] * Math.cos(th) - v[1] * Math.sin(th), v[0] * Math.sin(th) + v[1] * Math.cos(th)];
const mean = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

/** The long axis of a point cloud (radians), or null when it has none (round, like an EZ bar end-on). */
function axisOf(pts, c) {
  let xx = 0, yy = 0, xy = 0;
  for (const p of pts) { const dx = p[0] - c[0], dy = p[1] - c[1]; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
  const tr = xx + yy, det = xx * yy - xy * xy;
  const disc = Math.sqrt(Math.max(tr * tr / 4 - det, 0));
  const l1 = tr / 2 + disc, l2 = tr / 2 - disc;
  return l1 > 2 * Math.max(l2, 1e-6) ? 0.5 * Math.atan2(2 * xy, xx - yy) : null;
}

/** The turn from axis a to axis b the short way round (an axis has no head or tail): -90° .. 90°. */
function turn(a, b) {
  if (a === null || b === null) return 0;
  let d = b - a;
  while (d > Math.PI / 2) d -= Math.PI;
  while (d <= -Math.PI / 2) d += Math.PI;
  return d;
}

/**
 * One load, A (drawn on key a, wrist wa) to B (key b, wrist wb), at u
 * with the wrist now at w. Its middle keeps its place against the wrist
 * (blended between the keys), it turns the short way round its long axis,
 * and each point moves toward the nearest point of the other key's
 * drawing, so u 0 draws A and u 1 draws B exactly. Each side draws its
 * own primitives (A's up to half way, then B's). A load only one key
 * draws follows its wrist to half way and goes; with hidden (the far
 * hand's load, which a still leaves out because the body hides it, not
 * because it was set down) it follows its wrist the whole way.
 */
export function carry(A, wa, B, wb, w, u, { hidden = false } = {}) {
  if (!A.length || !B.length) {
    const [P, wp, show] = A.length ? [A, wa, hidden || u < 0.5] : [B, wb, hidden || u >= 0.5];
    return P.length && show ? mapPoints(P, (p) => add(p, sub(w, wp))) : [];
  }
  const pa = pointsOf(A), pb = pointsOf(B);
  const ca = mean(pa), cb = mean(pb);
  const th = turn(axisOf(pa, ca), axisOf(pb, cb));
  const c = add(w, lerp2(sub(ca, wa), sub(cb, wb), u));
  const [P, cp, qs, cq, t, v] = u < 0.5 ? [A, ca, pb, cb, th, u] : [B, cb, pa, ca, -th, 1 - u];
  const Q = qs.map((q) => rot(sub(q, cq), -t)); // the other drawing, turned back into this one's frame
  const nearest = (l) => Q.reduce((best, q) => ((q[0] - l[0]) ** 2 + (q[1] - l[1]) ** 2 < (best[0] - l[0]) ** 2 + (best[1] - l[1]) ** 2 ? q : best), Q[0]);
  return mapPoints(P, (p) => { const l = sub(p, cp); return add(c, rot(lerp2(l, nearest(l), v), v * t)); });
}

// ---- the picture -------------------------------------------------------------------

/**
 * A loop frame as primitives, drawn like the rep loop's frames (card.js
 * scene mode 'demo': a 200 x 200 picture, no title, words or cues).
 * at: 0..n over wayIn's keys. start: the weight in words, under the floor.
 */
export function wayScene(move, at, { start = null } = {}) {
  const { j, far, near, top, key } = wayFrame(move, at);
  const f = body(j);
  const card = cardOf(move, key);
  const P = [
    ...(card.kit ?? move.kit)(j, isSetup(key) ? 'setup' : key),
    ...f.farArm, ...far, ...f.farLeg, ...f.trunk, ...f.nearLeg,
    ...(top ? [] : near), ...f.nearArm, ...(top ? near : []),
  ];
  const out = [...cardFrame(PIC), ...scaled(move, P)];
  if (start) out.push(startLine(start));
  return out;
}

/**
 * A loop point's figure and load, in pose units: j (joints), far and near
 * (the loads, carried by their wrists), top (near drawn over the near arm)
 * and key (the nearer key card, whose kit draws).
 */
export function wayFrame(move, at) {
  const keys = wayIn(move);
  if (!keys) throw new Error(`${move.id} has no way-in loop`);
  const { a, b, u, near: key } = span(keys, at);
  const ja = joints(poseOf(move, a)), jb = joints(poseOf(move, b));
  const j = joints(tweenPose(poseOf(move, a), poseOf(move, b), u));
  const la = loadOf(move, a, ja), lb = loadOf(move, b, jb);
  return {
    j, key, top: (u < 0.5 ? la : lb).top,
    far: carry(la.far, ja.far.wrist, lb.far, jb.far.wrist, j.far.wrist, u, { hidden: true }),
    near: carry(la.near, ja.near.wrist, lb.near, jb.near.wrist, j.near.wrist, u),
  };
}

/** A loop frame as an SVG element string (the rep loop's frame size and class). */
export function waySvg(move, at, opts = {}) {
  const label = `${move.name}: ${(move.cards.setup.title ?? 'set up').toLowerCase()}, moving`;
  return `<svg class="st-fig" viewBox="0 0 ${PIC} ${PIC}" role="img" aria-label="${esc(label)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${wayScene(move, at, opts).map(toSvg).join('')}</svg>`;
}

/** The sheet's line under the lift's name (the page and its text twin, render.js techView, share it). */
export function sheetMeta(move) {
  const way = wayIn(move) ? `tap 0 to see the ${(move.cards.setup.title ?? 'set up').toLowerCase()}, 1, 2 or 3 to see the rep` : 'tap 1, 2 or 3 to see it move';
  return `${tempoLine(move)}. Swipe the pictures left to right; ${way}.`;
}
