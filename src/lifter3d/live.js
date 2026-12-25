/**
 * The 3D lifter in the running workout. One stage holds every lift of the day, drawn by the same code as the scenes on the TV (lift.js,
 * stage.js, spots.js), so what was looked at there is what runs here. The workout says where the rep is; this only shows it.
 * It knows nothing of sets, voices or saving, and it may throw: whoever calls it (../strength/in3d.js) then goes back to the flat figure.
 *
 *   const live = await makeLive(canvas, ids)     every lift built, drawn once and ready
 *   live.draw({ ex, lb, sec, tempo } | { ex, lb, k, back }, { width, height, room, by, mirrored })
 *     sec: seconds into the rep at the app's own tempo { down, up, hold }; or k: how far the rep is, 0..1, and back: true on the way home
 *     room: what to leave free beside him, shares of the picture [left, right, bottom, top]; by: ms since the last picture
 */
import { loadBody } from './body.js';
import { makeStage, fit } from './stage.js';
import { liftFor } from './lift.js';
import { camera } from './swing.js';
import { SPOTS, PLAIN } from './spots.js';
import { clamp } from './maths.js';

/** ms the picture takes to go out before another lift comes, and to come back: never a cut, never two men at once. */
export const FADE = { out: 220, back: 320 };

/** Seconds of one rep in four parts, in the order they come: away from the start, the stop there, back, the stop at home. */
export const parts = (starts, { down, up, turn, top }) => (starts === 'bottom' ? [up, top, down, turn] : [down, turn, up, top]);
/**
 * The scene's own second for a second of the app's rep. Each part is stretched to the app's time, so the ends of the rep are where the
 * voice says they are, and in between he moves like someone with a real weight, as the scene has it.
 */
export function warp(sec, app, own) {
  const whole = app.reduce((a, b) => a + b, 0); let s = ((sec % whole) + whole) % whole, at = 0;
  for (let i = 0; i < 4; i++) { if (s < app[i] || i === 3) return at + (app[i] ? s / app[i] : 0) * own[i]; s -= app[i]; at += own[i]; }
  return 0;
}
/** The scene's own second where the rep is k of the way, on the way out or back. clock(sec): how far the rep is. */
export function secondAt(k, back, clock, own) {
  let [a, b] = back ? [own[0] + own[1], own[0] + own[1] + own[2]] : [0, own[0]]; const want = clamp(k);
  if (!back && want >= 1) return own[0]; if (back && want <= 0) return b;
  for (let n = 0; n < 24; n++) { const m = (a + b) / 2; if (clock(m) < want === !back) a = m; else b = m; }
  return (a + b) / 2;
}

/** Let the page do what waits: a tap, the count, a word. */
const turn = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });

export async function makeLive(canvas, ids, { quality = 'laptop' } = {}) {
  const body = await loadBody(), stage = makeStage(canvas, body, { width: 640, height: 360, quality }), lifts = {};
  stage.set({ bells: 'dial' });
  for (const id of ids) { const lift = await liftFor(id, body, stage, 'dial', { even: true }); lifts[id] = { ...lift, own: parts(lift.starts, lift.beat), seats: new Map() }; lift.use(false); await turn(); }
  let on = null, weight, small = false, size = '', fade = 1, was = null, last = null, frame = null;
  const home = (id, w, h, room) => { const l = lifts[id], key = [w, h, ...room].join(); if (!l.seats.has(key)) l.seats.set(key, fit(camera({ at: [0, 0.8, 0], tall: 2, ...(SPOTS[id] ?? PLAIN).main }), l.keep(), w / h, room)); return l.seats.get(key); };
  const turnTo = (ex, lb, fixed) => {
    if (on !== ex) { if (on) lifts[on].use(false); lifts[ex].use(true); }
    if (weight !== lb || small !== fixed) stage.set({ lb, bells: fixed ? 'fixed' : 'dial' }); // null: a lift with no weight, or one that keeps its own
    on = ex; weight = lb; small = fixed;
  };
  const show = (want, { width, height, room }) => {
    const l = lifts[on], sec = want.sec != null ? warp(want.sec, parts(l.starts, { ...want.tempo, turn: want.tempo.hold, top: want.tempo.hold }), l.own) : secondAt(want.k, want.back, l.clock, l.own);
    stage.draw(l.solved(sec), home(on, width, height, room), { load: l.load(sec), breath: l.breath(sec), held: l.held }); last = { ex: on, sec, lb: weight, fixed: small };
  };
  const draw = (want, { width, height, room = [0.04, 0.04, 0.05, 0.04], by = 0, mirrored = false }) => {
    if (!lifts[want.ex]) throw new Error(`${want.ex} is not on the stage`);
    const lb = want.lb || null, fixed = Boolean(lb && want.fixed), new_ = on !== null && (on !== want.ex || weight !== lb || small !== fixed);
    if (size !== `${width}x${height}`) { size = `${width}x${height}`; stage.size(width, height); }
    if (new_ && by > 0) { fade = Math.max(0, fade - by / FADE.out); if (fade > 0) { canvas.style.opacity = fade; if (was) show(was, { width, height, room }); return; } }
    if (new_ || on === null) turnTo(want.ex, lb, fixed); else fade = Math.min(1, fade + by / FADE.back);
    canvas.style.opacity = fade; stage.mirrored(mirrored); was = want; frame = { width, height, room }; show(want, frame);
  };
  /** The last picture once more. */
  const again = () => was && show(was, frame);
  /**
   * Draw every lift once, so that nothing is built or compiled during a set, and see how long a picture takes, ms (the middle one of `pictures`).
   * The page gets a turn after each lift. The first lift tells: slower than `most` by far, and the rest isn't tried.
   */
  const tryOut = async ({ width, height, dots = null, pictures = 8, most = Infinity }) => {
    if (dots) stage.renderer.setPixelRatio(dots);
    const gl = stage.renderer.getContext(), dot = new Uint8Array(4), at = { width, height }, one = (ex, k) => { const t = performance.now(); draw({ ex, lb: weight ?? 25, k, back: false }, at); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); return performance.now() - t; };
    let ms = 0;
    for (const ex of ids) { one(ex, 0); one(ex, 1); ms = one(ex, 0.5); if (ms > most * 3) return ms; await turn(); }
    const all = Array.from({ length: pictures }, (_, i) => one(ids.at(-1), i / pictures)).sort((x, y) => x - y); return all[pictures >> 1];
  };
  const away = () => { on = null; was = null; fade = 1; for (const l of Object.values(lifts)) l.use(false); };
  return { draw, again, tryOut, away, stage, lifts, at: () => last, stop: () => stage.renderer.dispose() };
}
