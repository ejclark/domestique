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
 * Between two keys the figure moves as a body does (tween.js), and gear is
 * a set of things (rig.js), each in the picture for the whole loop: tracks()
 * says for every key whether a thing is held (then it keeps its place in
 * that hand, turning the short way round) or rests (then it waits where it
 * lies until the hand gets there, and stays where the hand leaves it). A
 * key that doesn't draw a thing (the thigh hides it, or nobody has picked
 * it up yet) doesn't make it vanish. So nothing changes shape, floats free
 * or pops in and out: test/strength/realism.test.js holds every lift to it.
 *
 * Panels, words and arrows on the still cards aren't part of the scene and
 * stay out of the loop. A Set up step that is only about the gear (load
 * the bar, bench to the wall) says still: true and isn't a key.
 *
 * Finish: the same loop backwards (Start -> ... -> step 1), the way out.
 * Pure: primitives as card.js draws them; technique-ui.js plays it.
 */
import { add, sub, len, lerp, lerp2, joints, body, worn, FLOOR, THICK } from './figure.js';
import { gripOf } from './grips.js';
import { gearIn, GEAR } from './rig.js';
import { tween } from './tween.js';
import { loadOf } from './load.js';
import { ON_ARM } from './ink-muscle.js';
import { deep, follows, rest } from './muscle-hue.js';
import { cardOf, isSetup, setupCards, poseOf, scaled, cardFrame, startLine, toSvg, scene, esc, tempoLine, PIC } from './card.js';

/** Seconds a step takes (eased) and the hold at each end of the loop. */
export const STEP_S = 1.5;
export const END_HOLD = 0.6;

/** Is this key part of getting set (a Set up step, or a leadin.js step before it)? Its kit and hold are the Set up card's. */
export const isLead = (key) => typeof key === 'string' && key.startsWith('lead-');
const kitKey = (key) => (isSetup(key) || isLead(key) ? 'setup' : key);

const sameView = (move, keys) => keys.every((k) => cardOf(move, k)?.view !== 'front');
const samePose = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The cards the way-in loop passes through, in order (the Set up steps,
 * then 'start'), or null when the move has none. A step whose pose is
 * the next key's is dropped (no still second in the loop).
 */
export function wayIn(move) {
  if (move.wayKeys) return move.wayKeys; // the whole way in, from standing with empty hands (leadin.js)
  const set = move.cards.setup;
  if (!set || set.loop === false) return null;
  const steps = setupCards(move);
  let keys = steps.length >= 2 ? [...steps, 'start'] : set.ghost === 'start' ? ['setup', 'start'] : null;
  if (!keys || !sameView(move, keys)) return null;
  keys = keys.filter((k) => !cardOf(move, k).still);
  keys = keys.filter((k, i) => i === keys.length - 1 || !samePose(poseOf(move, k), poseOf(move, keys[i + 1])));
  return keys.length >= 2 ? keys : null;
}

/** Does tapping this card play the way-in loop (forward: a Set up card; back: the Finish card)? */
export function wayCard(move, id) {
  const keys = wayIn(move);
  if (!keys) return null;
  if (isSetup(id) || isLead(id)) return 'in';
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

/** The pose at a loop point (0..n over wayIn's keys). */
export function wayPose(move, at) {
  const { a, b, u } = span(wayIn(move), at);
  return tween(poseOf(move, a), poseOf(move, b), u);
}

// ---- the gear: things that last the whole loop ------------------------------------

/** How near a hand has to be to a thing's middle to be holding it. */
const GRIP = 16;
/** A thing this close to where the next key's hand takes it is lying there already. */
const SNAP = 12;

/** Everything a key's still card draws that isn't the body: its kit and what the lifter holds. top: drawn over the arm. */
function drawnAt(move, key, j) {
  const card = cardOf(move, key);
  const kk = kitKey(key);
  const h = (card.hold ?? move.hold)(j, kk);
  const own = card.kit ? card.kit(j, kk) : [];
  const extra = card.extra ? card.extra(j) : [];
  return [...gearIn([...own, ...h.far, ...h.near]).map((g) => ({ ...g, top: false })), ...gearIn([...(h.over ?? []), ...extra]).map((g) => ({ ...g, top: true }))];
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

/** The turn from one way a handle points to another, the short way round (a handle has no head or tail): -90 .. 90 degrees. */
export function turn(a, b) {
  let d = (b - a) % 180;
  if (d > 90) d -= 180;
  if (d <= -90) d += 180;
  return d;
}

/** A thing drawn somewhere else: made again there (a dumbbell), or its own lines moved and turned as one piece. */
export function placed(g, at, { deg = g.deg, scale = g.scale, yaw = g.yaw } = {}) {
  if (g.make) return g.make(at, { deg, scale, yaw, faint: g.faint, cup: g.cup });
  const th = ((deg - g.deg) * Math.PI) / 180;
  const T = (p) => { const [x, y] = sub(p, g.at); return add(at, [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)]); };
  const mark = { ...g.prims[0]?.[GEAR], at, deg }; // its mark goes along: a look asks the mark whether a hand has it (ink-hands.js)
  return g.prims.map((p) => ({ ...p, [GEAR]: mark, ...(p.a ? { a: T(p.a), b: T(p.b) } : {}), ...(p.pts ? { pts: p.pts.map(T) } : {}), ...(p.at ? { at: T(p.at) } : {}) }));
}

const lowest = (g) => Math.max(...g.prims.flatMap((p) => pointsOf([p]).map((q) => q[1] + (p.r ?? 0))));

/**
 * The things in a move's way-in loop: { still: scenery primitives, things:
 * [{ id, hand, far, top, look, at: [per key] }] }. A key's entry is { deg,
 * scale, off } while held (off: its middle from the wrist, or from the
 * hips for a pad that lies on them) or { deg, scale,
 * spot } while it rests. look: how it is drawn, from the last key that
 * draws it, so its color and size never change on the way.
 */
export function tracks(move) {
  const keys = wayIn(move);
  const js = keys.map((k) => joints(poseOf(move, k)));
  const still = new Map();
  const seen = keys.map((k, i) => {
    const all = drawnAt(move, k, js[i]);
    // (from standing on, leadin.js, the weights are out of their cradles: an empty one reads as a step to use)
    for (const g of all.filter((x) => x.still && !(move.wayKeys && x.kind === 'cradle'))) still.set(JSON.stringify(g.prims), g.prims);
    return all.filter((x) => !x.still);
  });
  // a pair: the dim one is the far hand's. A thing on its own is one thing, however it is drawn.
  const kinds = [...new Set(seen.flat().map((g) => g.kind))];
  const things = [];
  for (const kind of kinds) {
    const pair = seen.some((l) => l.filter((g) => g.kind === kind).length > 1);
    for (const far of pair ? [true, false] : [false]) {
      const per = seen.map((l) => l.find((g) => g.kind === kind && (!pair || (g.faint || g.side === 'far') === far)) ?? null);
      if (per.some(Boolean)) things.push(track(per, js, { id: `${kind}${pair ? (far ? ' far' : ' near') : ''}`, far, pair }));
    }
  }
  return { still: [...still.values()].flat(), things };
}

/** Which way a thing points. */
const way = ({ deg, scale, yaw = 0 }) => ({ deg, scale, yaw });

/** Where a thing is carried: a hand, or the hips it lies on. */
const handOf = (j, hand) => (hand === 'hip' ? j.hip : j[hand].wrist);

/** One thing over the keys: which hand has it, and at each key where it is. */
function track(per, js, { id, far, pair }) {
  const reachOf = (s) => per.reduce((sum, g, i) => sum + (g ? Math.min(len(sub(g.at, js[i][s].wrist)), GRIP * 2) : 0), 0);
  const hand = per.some((g) => g?.onHips) ? 'hip' : pair ? (far ? 'far' : 'near') : reachOf('far') < reachOf('near') ? 'far' : 'near';
  const grip = (i) => handOf(js[i], hand);
  const held = (g, i) => (hand === 'hip' ? g.onHips : len(sub(g.at, grip(i))) <= GRIP);
  const at = per.map((g, i) => g && (held(g, i) ? { ...way(g), off: sub(g.at, grip(i)) } : { ...way(g), spot: g.at }));
  const first = at.findIndex(Boolean);
  at.forEach((x, i) => {
    if (x) return;
    const last = at.slice(0, i).findLast(Boolean);
    if (last) at[i] = last; // hidden behind the body: still where it was, in the hand or lying there
    else at[i] = lowest(per[first]) > FLOOR - 6 ? { ...way(per[first]), spot: per[first].at } : at[first]; // not picked up yet: on the floor where the hand will take it
  });
  // lying a touch away from where the hand takes it: it lies where the hand takes it
  at.forEach((x, i) => { const n = at[i + 1]; if (x.spot && n?.off) { const take = add(grip(i + 1), n.off); if (len(sub(take, x.spot)) <= SNAP) at[i] = { ...way(n), spot: take }; } });
  // a handle turns on from where it was (152° and -28° look the same, but not on the way there)
  at.forEach((x, i) => { if (i) at[i] = { ...x, deg: at[i - 1].deg + turn(at[i - 1].deg, x.deg) }; });
  const end = per.findLast(Boolean);
  const dim = per.find((g) => g && !g.side) ?? end;
  return { id, hand, far: hand === 'far' && pair, top: per.some((g, i) => g?.top && held(g, i)), look: { ...end, faint: pair ? far : end.faint, ...(end.make ? {} : { prims: end.prims }), ...(pair && far ? { faint: dim.faint } : {}) }, at };
}

/** A thing's primitives between key i and the next, u of the way, with the hands of j. */
function thingAt(t, i, u, j) {
  const a = t.at[i];
  const b = t.at[i + 1] ?? a;
  const deg = lerp(a.deg, b.deg, u);
  const scale = lerp(a.scale, b.scale, u);
  const yaw = lerp(a.yaw, b.yaw, u);
  const wrist = handOf(j, t.hand);
  if (a.spot && b.spot) return placed(t.look, lerp2(a.spot, b.spot, u), { deg, scale, yaw });
  if (a.spot && t.hand === 'hip') return placed(t.look, lerp2(a.spot, add(wrist, b.off), u), { deg, scale, yaw }); // a pad the hands lay on the hips
  if (a.spot) return placed(t.look, a.spot, way(a)); // it waits for the hand
  if (b.spot) return placed(t.look, lerp2(add(wrist, a.off), b.spot, u ** 4), { deg, scale, yaw }); // carried to where it is set down
  return placed(t.look, add(wrist, lerp2(a.off, b.off, u)), { deg, scale, yaw });
}

// ---- the picture -------------------------------------------------------------------

const marked = new Map();
/** The muscles a lift's rep marks, by name (some lifts add theirs on a card, not in `muscles`). */
function targets(move) {
  if (!marked.has(move.id)) marked.set(move.id, [...new Set(scene(move, 0).filter((p) => p.works).map((p) => p.works))]);
  return marked.get(move.id);
}

/**
 * A loop frame as primitives, drawn like the rep loop's frames (card.js
 * scene mode 'demo': a 200 x 200 picture, no title, words or cues).
 * at: 0..n over wayIn's keys. start: the weight in words, under the floor.
 */
export function wayScene(move, at, { start = null } = {}) {
  const { j, items, still, key } = wayFrame(move, at);
  const held = (side) => items.filter((t) => t.hand === side).flatMap((t) => t.prims);
  const f = body(j, { load: { near: held('near'), far: held('far') }, ...gripOf(move.id) });
  const pick = (far, top) => items.filter((t) => t.far === far && t.top === top).flatMap((t) => (top ? onTop(t, j, gripOf(move.id)) : t.prims));
  // the target muscle is marked from the first moment, in the calm green, and comes up to the rep's own as the way in ends
  const last = wayIn(move).length - 1;
  const near = Math.min(Math.max(at - last + 1, 0), 1);
  const marks = worn() ? targets(move).flatMap((m) => (worn().muscle(j, m, 'work') ?? []).map((p) => (p.c === 'work' ? { ...p, o: near * deep(loadOf(move, follows(move.id, m), j), move.id, m) } : { ...p, ...rest(move.id, m) }))) : [];
  const [onArm, onBody] = [marks.filter((p) => ON_ARM.has(p.works)), marks.filter((p) => !ON_ARM.has(p.works))];
  const P = [
    ...still, ...(move.wayKit ?? move.kit)(j, kitKey(key)),
    ...f.farArm, ...pick(true, false), ...f.farLeg, ...pick(true, true), ...f.trunk, ...f.nearLeg,
    ...onBody, ...pick(false, false), ...f.nearArm, ...onArm, ...pick(false, true),
  ];
  const out = [...cardFrame(PIC), ...scaled(move, worn() ? P.map(worn().mark) : P)];
  if (start) out.push(startLine(start));
  return out;
}

/** The same moment without the lifter: the place and every weight in it (passage.js draws the body on its own). */
export function wayWorld(move, at) {
  const { j, items, still, key } = wayFrame(move, at);
  return [...still, ...(move.wayKit ?? move.kit)(j, kitKey(key)), ...items.flatMap((t) => t.prims)];
}

/** A thing drawn over the arm that holds it: a navy edge so it parts from the light body, and the fist back round its handle. */
function onTop(t, j, grip) {
  if (worn()) return [...t.prims, ...worn().hand(j, t.hand, t.prims, grip)];
  const fist = { k: 'circle', at: j[t.hand].wrist, r: THICK.fist, c: t.far ? 'far' : 'body' };
  const edge = t.prims.map((p) => (p.k === 'line' ? { ...p, w: p.w + 3.5, c: 'bg' } : { ...p, stroke: 'bg', sw: (p.sw ?? 0) + 3.5 }));
  return [...edge, ...t.prims, { ...fist, r: fist.r + 1.75, c: 'bg' }, fist];
}

const plans = new WeakMap();
const planOf = (move) => { if (!plans.has(move)) plans.set(move, tracks(move)); return plans.get(move); };

/**
 * A loop point's figure and gear, in pose units: j (joints), items (each
 * thing: id, hand, far, top, prims), still (scenery), key (the nearer key
 * card), and near / far (the gear by the hand that has it).
 */
export function wayFrame(move, at) {
  const keys = wayIn(move);
  if (!keys) throw new Error(`${move.id} has no way-in loop`);
  const { a, u, near: key } = span(keys, at);
  const i = keys.indexOf(a);
  const j = joints(wayPose(move, at));
  const { still, things } = planOf(move);
  const items = things.map((t) => ({ id: t.id, hand: t.hand, far: t.far, top: t.top, prims: thingAt(t, i, u, j) }));
  const of = (side) => items.filter((t) => (t.hand === 'far' ? 'far' : 'near') === side).flatMap((t) => t.prims);
  return { j, key, items, still, near: of('near'), far: of('far') };
}

/** A loop frame as an SVG element string (the rep loop's frame size and class). */
export function waySvg(move, at, { box = `0 0 ${PIC} ${PIC}`, ...opts } = {}) {
  const label = `${move.name}: ${(move.cards.setup.title ?? 'set up').toLowerCase()}, moving`;
  return `<svg class="st-fig" viewBox="${box}" role="img" aria-label="${esc(label)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${wayScene(move, at, opts).map(toSvg).join('')}</svg>`;
}

/** The sheet's line under the lift's name (the page and its text twin, render.js techView, share it). */
export function sheetMeta(move) {
  const way = wayIn(move) ? `tap 0 to see the ${(move.cards.setup.title ?? 'set up').toLowerCase()}, 1, 2 or 3 to see the rep` : 'tap 1, 2 or 3 to see it move';
  return `${tempoLine(move)}. Swipe the pictures left to right; ${way}.`;
}
