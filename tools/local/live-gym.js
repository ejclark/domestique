/**
 * The 3D lifter, running on the big screen, with its camera, light, green and pace changed while it runs (live.mjs puts it in the page
 * as a module; live-versions.js has the calls). It uses the lifter's own stage, lesson clock and camera path, and draws nothing of its own.
 *
 *   camera: { round, up, near, side, high, turn }   degrees round him (0 his left side, 90 his front), degrees above level, how near
 *            (1.2: a fifth nearer), metres sideways and up, and degrees a second to go on turning
 *   first, second: { round, up, near, side, high }  the same for the places the camera swings to
 *   pace: 0.8    hold, go, back: seconds at a place, getting there, coming home    swing: false   the reps alone     words: false     name: false
 *   freeze: 'top' | 'bottom' | 'first' | 'second' | 'wide' (elbows too far out) | a second in the clip, or false: run on
 *   lines: false | true | 'stay'   the line or angle to hold: none, each in its turn, or all of them all the time in the main view
 *   green: 1.5 (strength)      light: { all, key, edge, fill }   times what they are      look: 'studio' and the others in looks.js
 *   line: { text }  or  second line …     colors: { skin, cloth, shoe, band, hair }: '#…'   bells: 'dial' (its plates and its number are the weight's) or 'round', lb: 30 (the lift's own unless said)
 */
import { makeStage, fit } from 'app/src/lifter3d/stage.js';
import * as Body from 'app/src/lifter3d/body.js';
import { swingClock, swingAt, camera, seatOf, PACE } from 'app/src/lifter3d/swing.js';
import { SPOTS, PLAIN } from 'app/src/lifter3d/spots.js';
import { HOLD, holdTime } from 'app/src/lifter3d/hold.js';
import { LIFTS, loadLifts } from 'app/src/lifter3d/lifts/index.js';
import * as Marks from 'app/src/lifter3d/marks.js';
import { EXERCISES } from 'app/src/strength/library.js';
import { LOOKS, LOOK } from 'app/src/lifter3d/looks.js';
import * as T from 'app/src/lifter3d/vendor/three.js';
import { liftFor } from 'app/tools/lifter3d/lift-source.mjs';
import { makeWatch } from 'app/live-watch.js';

const { drawMark, drawName } = Marks; // drawName: since Dec 25
const spec = window.liveSpec;
const born = performance.now();
const PLACES = ['first', 'second'];
const KNOWN = { camera: 'object', first: 'object', second: 'object', pace: 'number', hold: 'number', go: 'number', back: 'number', swing: 'boolean', words: 'boolean', name: 'boolean', freeze: null, lines: null, green: 'number', light: 'object', look: 'string', line: 'object', colors: 'object', bells: 'string', lb: 'number' };
const INSIDE = { camera: ['round', 'up', 'near', 'side', 'high', 'turn'], first: ['round', 'up', 'near', 'side', 'high'], second: ['round', 'up', 'near', 'side', 'high'], light: ['all', 'key', 'edge', 'fill'], line: ['text'], colors: ['skin', 'cloth', 'shoe', 'band', 'hair'] };
const number = (c) => Number.parseInt(c.slice(1), 16);

const c = document.querySelector('canvas');
const x = c.getContext('2d');
const gl = document.createElement('canvas');
const bytes = Uint8Array.from(atob(spec.body.bin), (b) => b.charCodeAt(0)).buffer;
const body = Body.unpack(spec.body.info, Body.opened ? await Body.opened(bytes) : bytes); // squeezed since Dec 25
const arm = body.info.bones?.find((b) => b.name === 'upperarm01.L')?.head;
const shoulder = arm && [arm[0] - 0.012, arm[1] - 0.005, arm[2] + 0.062]; // the front of it, as swing.html has it: a red spot when too wide
let stage, lift, spots, base, clock, was, holds, goes; // was: the lamps as the look has them
let homes = new Map();
let watch = null; // live-watch.js
const seen = { frames: 0, faults: {} }; // every moment drawn so far, and what was wrong in it: { what: [first second, how many] }
const note = (faults, at) => { seen.frames += 1; for (const f of faults) { seen.faults[f] ??= [at, 0]; seen.faults[f][1] += 1; } };
let W = 0, H = 0, sec = 0, turned = 0, now = {};

/** The picture's size. The room stays as it is: a room made anew stands there with its own bench and no dumbbells until the lift is in it. */
function size() {
  W = innerWidth; H = innerHeight; c.width = W; c.height = H;
  stage?.renderer.setSize(W, H, false);
  homes = new Map();
}
async function build() {
  const look = { ...(LOOKS[now.look] ?? LOOKS[LOOK]) };
  if (now.colors) look.body = { ...look.body, ...Object.fromEntries(Object.entries(now.colors).map(([k, v]) => [k, number(v)])) };
  watch ??= makeWatch(body, spec.at.lift === 'db-bench' ? null : (await loadLifts([spec.at.lift]))[spec.at.lift]);
  size();
  stage = makeStage(gl, body, { width: W, height: H, look, quality: spec.quality ?? 'laptop' });
  watch.met(stage);
  const bells = now.bells ?? 'dial';
  stage.set({ bells, lb: now.lb }); // unsaid: the lift's own
  lift = await liftFor(spec.at.lift, body, stage, bells);
  ({ spots, main: base } = SPOTS[spec.at.lift] ?? PLAIN);
  holds = HOLD[spec.at.lift]?.show ?? [];
  const end = (t) => { const s = lift.solved(t); return [s, lift.gear(s, t)]; };
  const [[start, g0], [far, g1]] = [end(0), end(lift.when.far)];
  goes = { start, far, gear: { start: g0, far: g1 } };
  was = { all: stage.renderer.toneMappingExposure, lamps: stage.lights.map((l) => l.intensity) };
}

/** A seat, moved the way a change says. */
const moved = (seat, o = {}) => ({ ...seat, round: o.round ?? seat.round, up: o.up ?? seat.up, tall: seat.tall / (o.near ?? 1), slide: (seat.slide ?? 0) - (o.side ?? 0), at: [seat.at[0], seat.at[1] - (o.high ?? 0), seat.at[2]] });
let points = null;
/** Where the camera is at home: it always holds the whole of him, then goes as near as it was asked to. */
function home() {
  const o = { ...base, ...now.camera };
  const key = [o.round, o.up, W, H].join();
  points ??= lift.keep();
  if (!homes.has(key)) homes.set(key, seatOf(fit(camera({ at: [0, 0.8, 0], tall: 2, round: o.round, up: o.up }), points, W / H, [0.04, 0.04, 0.05, 0.04])));
  return { ...moved(homes.get(key), { near: o.near, side: o.side, high: o.high }), round: homes.get(key).round + turned };
}
const places = () => spots.map((s, i) => { const o = now[PLACES[i]]; return o ? { ...s, seat: (solved) => moved({ slide: 0, ...(typeof s.seat === 'function' ? s.seat(solved) : s.seat) }, o) } : s; });

function wear(v) {
  now = v;
  const say = (s) => s.say.map((l, i) => ({ ...l, line: i === 0 && v.line?.text ? v.line.text : l.line }));
  clock = swingClock({ rep: lift.rep, holds: (reps) => holds.map((h) => holdTime(h, { rep: lift.rep, far: lift.when.far, reps })), before: 1, after: 1, pace: { ...PACE, ...Object.fromEntries(['hold', 'go', 'back'].filter((k) => v[k]).map((k) => [k, v[k]])), ...(v.hold && { each: v.hold }) }, spots: v.swing === false ? [] : spots.map((s) => ({ ...s, say: say(s), when: lift.when[s.when] })) });
  const l = { all: 1, key: 1, edge: 1, fill: 1, ...v.light };
  stage.renderer.toneMappingExposure = was.all * l.all;
  const sky = stage.lights.findIndex((lamp) => lamp.isHemisphereLight); // the key, the lamps behind him, the sky, then what goes with the camera
  stage.lights.forEach((lamp, i) => { lamp.intensity = was.lamps[i] * (i === 0 ? l.key : i < sky ? l.edge : l.fill); });
  if (!v.camera?.turn) turned = 0;
}
/** The second a freeze names. */
function stopAt() {
  const f = now.freeze;
  if (f === undefined || f === false) return null;
  if (typeof f === 'number') return f;
  const ends = LIFTS[spec.at.lift]?.starts === 'bottom' ? { bottom: 0, top: lift.when.far } : { top: 0, bottom: lift.when.far };
  if (f in ends) return { rep: ends[f] };
  if (f === 'wide') { // the elbows out too far, where a lift shows that
    for (let s = 0; s < clock.length; s += 0.1) if (clock.at(s).drift > 0.99) return s + 0.4;
    return null;
  }
  const i = PLACES.indexOf(f);
  const look = clock.beats.find((b) => b.kind === 'look' && b.spot === i);
  return look ? look.from + (now.go ?? PACE.go) + 1 : null;
}
const momentAt = (s) => (typeof s === 'object' ? { rep: s.rep, go: 0, spot: null, said: null, line: null, hold: null, show: 0 } : clock.at(s % clock.length));

function draw() {
  const m = momentAt(stopAt() ?? sec);
  const drift = m.drift ?? 0; // 0 right, 1 the elbows too wide
  const solved = lift.solved(m.rep, drift);
  const said = m.said == null ? null : spots[m.spot].say[m.said];
  const mark = said?.mark?.(solved, lift.gear(solved, m.rep));
  if (shoulder && stage.mark) stage.mark(mark?.sore ? { sore: { at: shoulder, show: Math.min(1, drift * 1.5 - 0.4) } } : {});
  const cam = swingAt(m, home(), places(), solved);
  stage.draw(solved, cam, { load: Math.min(lift.load(m.rep) * (now.green ?? 1), 1.8), light: m.light ?? 1, held: lift.held, view: [0, 0, W, H] });
  note(watch.things(stage, solved), Math.round((m.rep ?? 0) * 10) / 10);
  x.drawImage(gl, 0, 0, W, H);
  if (now.name !== false) drawName?.(x, W, H, EXERCISES[spec.at.lift]?.name, lift.weight);
  if (said && now.words !== false) drawMark(x, W, H, stage.project, mark, m.line, m.show, lift.outline(solved, m.rep), { stay: m.stay, bad: said.bad });
  if (now.lines === false || m.go > 0) return;
  const round = home().round;
  if (now.lines === 'stay') for (const h of holds) drawMark(x, W, H, stage.project, { ...h.mark(goes, round), label: null, words: null }, null, 1);
  else if (m.hold != null) drawMark(x, W, H, stage.project, holds[m.hold].mark(goes, round), now.words === false ? null : holds[m.hold].line, m.show);
}

/** The rules a 3D picture can be asked in numbers: he is whole and big in the main view, the edge is dark, one line at a time. */
function look() {
  const out = [];
  const seat = camera(home());
  const cam = new T.PerspectiveCamera(seat.fov, W / H, 0.05, 40);
  cam.position.set(...seat.from); cam.lookAt(...seat.to); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const on = points.map((p) => { const v = new T.Vector3(...p).project(cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; });
  const [l, r, t, b] = [Math.min(...on.map((p) => p[0])), Math.max(...on.map((p) => p[0])), Math.min(...on.map((p) => p[1])), Math.max(...on.map((p) => p[1]))];
  const over = Math.max(-l, r - 1, -t, b - 1);
  if (over > 0.005) out.push(`the lifter is cut off at an edge, by ${Math.round(over * 100)}% of the picture`);
  if (b - t < 0.6 && r - l < 0.6) out.push(`the lifter fills only ${Math.round((b - t) * 100)}% of the height (at least 60%)`);
  if (seat.from[1] < 0.02) out.push('the camera is under the floor');
  const words = now.line?.text?.trim().split(/\s+/).length ?? 0;
  if (words > 8) out.push(`a line of ${words} words (at most 8)`);
  return out;
}

/** Whole loops at once, nothing painted: each moment is set up as it is for a picture, and looked at. */
async function loops({ loops: n = 2, by = 0.1 }) {
  const paint = stage.renderer.render, was0 = sec, all = {};
  let frames = 0;
  stage.renderer.render = () => {};
  try {
    for (sec = 0; sec < n * clock.length; sec += by) {
      draw();
      const m = clock.at(sec % clock.length);
      const solved = lift.solved(m.rep, m.drift ?? 0);
      for (const f of [...watch.things(stage, solved), ...watch.through(stage, solved)]) { all[f] ??= [Math.round(sec * 10) / 10, 0]; all[f][1] += 1; }
      frames += 1;
      if (frames % 40 === 0) await new Promise((ok) => { setTimeout(ok); });
    }
  } finally { stage.renderer.render = paint; sec = was0; }
  return { live: seen, loops: { frames, faults: all } };
}
let last = null;
function tick() {
  const n = performance.now();
  const by = last === null ? 0 : Math.min((n - last) / 1000, 0.25) * (now.pace ?? 1);
  last = n;
  if (stopAt() === null) sec += by;
  turned += by * (now.camera?.turn ?? 0);
  if (innerWidth !== W || innerHeight !== H) size();
  draw();
  requestAnimationFrame(tick);
}

const same = (v) => JSON.stringify([v.look, v.colors, v.bells, v.lb]);
const V = window.liveVersions({
  first: spec.tweaks ?? {}, wear, look, fromStart: same,
  unknown: (o) => Object.entries(o).flatMap(([k, v]) => {
    if (!(k in KNOWN)) return [k];
    if (v === null || KNOWN[k] === null) return [];
    if (typeof v !== KNOWN[k]) return [`${k} as a ${typeof v}`];
    if (k === 'look' && !LOOKS[v]) return [v];
    return typeof v === 'object' ? Object.keys(v).filter((i) => !INSIDE[k].includes(i)).map((i) => `${k}.${i}`) : [];
  }),
  names: () => ({ names: KNOWN && Object.keys(KNOWN).map((k) => (INSIDE[k] ? `${k}: ${INSIDE[k].join(' ')}` : k)), looks: Object.keys(LOOKS), camera: { ...base, ...now.camera }, times: { hold: PACE.hold, go: PACE.go, back: PACE.back } }),
  watch: loops,
  more: () => ({ screen: 'gym', watched: true, length: clock && Math.round(clock.length * 10) / 10 }),
});
now = V.now();
await build();
V.wear();
sec = spec.at.sec ?? 0;
draw();
document.documentElement.classList.remove('live-wait');
V.ready({ tookMs: Math.round(performance.now() - born) });
requestAnimationFrame(tick);
