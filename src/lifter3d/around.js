/**
 * Looking at him from any side (Eric, Dec 27: "be able to inspect from different angles"): a word ("side", "front", "closer") or a hand on the picture turns the camera round
 * him, in a set and in a rest, and nothing else hears of it: not the count, not the clock, not the lesson. The place he picked stays for that lift until he says "back".
 *
 * Numbers only: nothing draws here, and nothing loads three.js. live.js asks for the camera each picture; ../strength/in3d.js passes on words and drags.
 *
 *   const around = makeAround()
 *   around.turn(ex, name, home, front)   one of NAMES; home: where the camera would be now { round, up }, front: the angle a camera in front of him stands at. Answers what it is now
 *   around.drag(ex, [right, down], home) shares of the picture's height a finger moved: he turns with it, as if held
 *   around.zoom(ex, by, home)            a wheel or two fingers: more is nearer
 *   around.at(ex, by)                    ms since the last picture -> { round, up, near, go } or null while he has the camera's own place. near: 0 all of him, 1 what the lift is about, 2 nearer still; go: how far from the camera's own way
 *   around.now(ex)                       the name of the place, 'hand' when a hand put it there, or null
 */
import { clamp, mix } from './maths.js';

export const NAMES = ['side', 'other', 'front', 'behind', 'above', 'left', 'right', 'closer', 'away', 'home'];
/** Seconds the camera takes to a place that was asked for, and how soon it is where a hand has pulled it. */
export const PACE = { go: 0.9, hand: 0.09 };
/** Degrees above level: from the floor's own height to nearly straight down. */
export const UPS = { low: 2, high: 84 };
/** Degrees a whole picture height of dragging turns him. */
const TURN = 170, TILT = 90;
/** Nearer than this he is a wall of skin. */
const NEAREST = 2;

/** From one angle to another the short way round. */
export const short = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;
const ease = (u) => { const x = clamp(u); return x * x * x * (x * (x * 6 - 15) + 10); };

/**
 * Where a word stands. high: how far up a camera in front of him stands: level where a mark is read off from there. Square to him, so that a straight back is straight and level thighs are level; his side is the one that is nearest to what the lift shows by itself.
 * @param {string} name @param {{round: number, up: number}} home the lift's own view @param {number} front
 */
export function placeOf(name, home, front, high = 8) {
  const [a, b] = [front - 90, front + 90], near = Math.abs(short(home.round, a)) <= Math.abs(short(home.round, b)) + 1e-6 ? a : b;
  return { side: { round: near, up: 3 }, other: { round: near + 180, up: 3 }, front: { round: front, up: high }, behind: { round: front + 180, up: 8 }, above: { round: home.round, up: 78 } }[name] ?? null;
}

/** Degrees the picture takes in: as everywhere, and from square beside him. He reads that view as a ruler (Eric, Dec 27), and through the usual lens a weight that is nearer the camera than his other hand looks level with fingers it is 5 cm short of; from far away through a long lens it doesn't. */
export const LENS = { usual: 28, side: 7 };
/** The lens for a direction: the long one only near square on to his side, or all the way round him for a lift whose marks are read from the front too (round_). @param {number} round @param {number} up @param {number} front */
export const lensAt = (round, up, front, round_ = false) => { const off = (round_ ? 0 : Math.min(Math.abs(short(round, front - 90)), Math.abs(short(round, front + 90)))) + Math.max(0, up - 6), u = clamp((off - 3) / 22), k = 1 - u * u * (3 - 2 * u); return 2 * Math.atan(Math.exp(mix(Math.log(Math.tan((LENS.usual * Math.PI) / 360)), Math.log(Math.tan((LENS.side * Math.PI) / 360)), k))) * (180 / Math.PI); };

export function makeAround() {
  const all = new Map();
  /** The state of a lift's camera, made when it is first moved: it starts where the camera is. */
  const of = (ex, home) => { if (!all.has(ex)) { const at = { round: home.round, up: home.up, near: 0 }; all.set(ex, { from: at, to: at, u: 1, now: at, go: 0, on: false, name: null, side: null }); } return all.get(ex); };
  const glide = (s, to, name) => { const starts = !s.on && s.go < 0.01; Object.assign(s, { from: starts ? { ...to } : { ...s.now }, to, u: starts ? 1 : 0, on: true, name, hand: false }); if (starts) s.now = { ...to }; };
  return {
    turn(ex, name, home, front, high) {
      const s = of(ex, home), was = s.on ? s.to : { round: home.round, up: home.up, near: 0 };
      if (name === 'home') { s.on = false; s.name = null; return null; }
      if (name === 'closer' || name === 'away') { const near = clamp(Math.round(was.near + (name === 'closer' ? 1 : -1)), 0, NEAREST); if (!near && !s.side && s.name !== 'hand') return this.turn(ex, 'home', home, front); glide(s, { ...was, near }, s.name ?? 'closer'); return s.name; }
      const place = name === 'left' || name === 'right' ? { round: was.round + (name === 'right' ? 45 : -45), up: was.up } : placeOf(name, home, front, high); if (!place) return s.on ? s.name : null;
      s.side = name; glide(s, { ...place, near: was.near }, name); return name;
    },
    drag(ex, [right, down], home) {
      const s = of(ex, home); if (!s.on) glide(s, { round: home.round, up: home.up, near: 0 }, 'hand');
      const to = { ...s.to, round: s.to.round + right * TURN, up: clamp(s.to.up + down * TILT, UPS.low, UPS.high) }; Object.assign(s, { to, hand: true, on: true, name: 'hand', side: null }); return 'hand';
    },
    zoom(ex, by, home) { const s = of(ex, home); if (!s.on) glide(s, { round: home.round, up: home.up, near: 0 }, 'hand'); Object.assign(s, { to: { ...s.to, near: clamp(s.to.near + by, 0, NEAREST) }, hand: true, name: 'hand' }); return 'hand'; },
    at(ex, by) {
      const s = all.get(ex); if (!s) return null; const sec = Math.max(0, by) / 1000;
      s.go = clamp(s.go + (s.on ? 1 : -1) * (sec / (s.on && s.hand ? PACE.hand * 2 : PACE.go))); // under a hand it is there at once
      if (!s.on && s.go <= 0) { all.delete(ex); return null; }
      if (s.hand) { const k = 1 - Math.exp(-sec / PACE.hand); s.now = { round: mix(s.now.round, s.to.round, k), up: mix(s.now.up, s.to.up, k), near: mix(s.now.near, s.to.near, k) }; } else {
        s.u = clamp(s.u + sec / PACE.go); const k = ease(s.u); s.now = { round: s.from.round + short(s.from.round, s.to.round) * k, up: mix(s.from.up, s.to.up, k), near: mix(s.from.near, s.to.near, k) };
      }
      return { ...s.now, go: s.go };
    },
    now: (ex) => { const s = all.get(ex); return s?.on ? s.name : null; },
    clear() { all.clear(); },
  };
}

const LEGS = new Set(['split-squat', 'rfe-split-squat', 'rfe-1half', 'reverse-lunge', 'goblet-squat', 'db-squat', 'bodyweight-squat', 'calf-raise', 'calf-raise-bw', 'leg-extension', 'leg-curl']);
const HIPS = new Set(['rdl', 'ez-rdl', 'sl-rdl', 'db-hip-thrust', 'ez-hip-thrust', 'glute-bridge', 'reverse-crunch', 'dead-bug']);
/**
 * What fills the picture when they ask for "closer": the part the lift is about, wherever it goes in a rep. Legs from the hips at the bottom down, the hips, or the arms and what they hold.
 * @param {string} ex @param {object[]} poses him solved at both ends and halfway @param {string|null} one the one arm that works
 */
export function closeTo(ex, poses, one = null) {
  const sides = one ? [one] : ['L', 'R'], round = (p, r) => [[p[0] - r, p[1], p[2]], [p[0] + r, p[1], p[2]], [p[0], p[1] - r, p[2]], [p[0], p[1] + r, p[2]]].map((q) => [q[0], Math.max(0, q[1]), q[2]]);
  return poses.flatMap(({ joints: j, grip }) => (LEGS.has(ex) ? ['L', 'R'].flatMap((d) => [...round(j[d].knee, 0.09), ...round(j[d].ankle, 0.14)]) : HIPS.has(ex) ? [...round(j.hips, 0.2), ...['L', 'R'].flatMap((d) => round(j[d].knee, 0.08))]
    : sides.flatMap((d) => [...round(j[d].shoulder, 0.1), ...round(j[d].elbow, 0.08), ...round(grip[d].at, 0.12)])));
}
