/**
 * What is drawn in the room beside him, in chalk (chalk.js), as a commentator draws on a replay (Eric, Dec 27). One mark at a time, drawn while he watches, each the answer to
 * a question the picture alone leaves open. Never on his skin and never a color on a muscle: a mark stands behind the arm or on the floor, and what is in front of it hides it.
 *
 *   row          how does the weight travel?   The weight holds the pen: broad on the pull, thin on the way down. By the second rep the whole path is there.
 *                And two ticks to stand by: where the front of the weight starts, and where it stops. Each shows only as the weight gets there.
 *   split-squat  how far apart are my feet?    A line on the floor from foot to foot. Then: does the back knee touch? The gap under it, at the bottom.
 *
 *   const hand = makeHand(ex, { pen(k), good(k) })   pen: where the weight is at k of the rep; good: him solved there
 *   hand.keep()              points that have to be in the picture for the mark and its words to be read
 *   hand.at({ k, back, by, on }) -> { strokes: [..] for chalk.js, say: { at, text, show } or null }   by: ms since the last picture; on: may anything be drawn now
 */
import { add, sub, mul, unit, clamp, mix, smooth, cross } from './maths.js';

/** Chalk of the same light blue as the one cue in a set and the step in a rest: --cue. */
export const TONE = 0x9be9f6;
/** Seconds: a mark on the floor from its first end to its last, how long a mark that is over takes to be wiped. */
const DRAW = 0.9, WIPE = 0.5;
/** Metres: the pull, the way back beside it, a line on the floor. */
const BROAD = 0.03, THIN = 0.011, LINE = 0.022;
/** What is left of a stroke once the next one is being drawn. */
const LEFT = 0.6;

const some = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** A stroke begins and ends light, as a hand has it. */
const pressed = (w, a = 0.1, b = 0.1) => (u) => w * (0.45 + 0.55 * smooth(0, a, u)) * (0.5 + 0.5 * smooth(0, b, 1 - u));
const line = (pts, wide, ink = 1, tone = TONE) => ({ pts, wide: typeof wide === 'function' ? wide : () => wide, ink: typeof ink === 'function' ? ink : () => ink, tone });
/** Two short strokes back from the end of a line: which way it went. */
function head(pts, size, wide, ink, face) {
  const end = pts.at(-1), way = unit(sub(end, pts[Math.max(0, pts.length - 6)])), out = unit(cross(way, face)); return [1, -1].map((s) => line(some(8, (u) => add(end, add(mul(way, -size * u), mul(out, s * size * 0.62 * u)))), pressed(wide, 0.02, 0.5), ink));
}

/**
 * How broad the pull is where the weight goes at that speed, for a try (Eric, Dec 27: "more headroom"): a pen that goes slowly leaves more. As much chalk in all as the even line has, and one
 * swell at each end, never a wobble. speed(k): metres a second. @returns {number[]} 41 widths, metres
 */
export function widths(speed, wide = BROAD) {
  const v = some(40, (k) => Math.max(speed(k), 0.01)), mid = [...v].sort((a, b) => a - b)[20], raw = v.map((x) => clamp((mid / x) ** 1.1, 0.4, 2.4)), soft = raw.map((_, i) => { const near = raw.slice(Math.max(0, i - 3), i + 4); return near.reduce((a, b) => a + b, 0) / near.length; }), mean = soft.reduce((a, b) => a + b, 0) / 41;
  return soft.map((x) => (wide * x) / mean);
}
/**
 * The path of the weight, on a wall just behind the arm that lifts it. up: is it the way out of the rep that pulls?
 * The way back runs a finger's width beside the pull, so both can be seen: broad where he works, thin where he lets it down slowly.
 */
function path({ pen, back: behind, speed = null, front = null }) {
  const wide = speed && widths(speed), at = (k) => { const n = clamp(k) * 40, i = Math.min(39, Math.floor(n)); return mix(wide[i], wide[i + 1], n - i); };
  const pts = some(40, (k) => add(pen(k), behind)), flat = unit(behind), beside = pts.map((p, i) => add(p, mul(unit(cross(sub(pts[Math.min(i + 1, 40)], pts[Math.max(i - 1, 0)]), flat)), -0.03)));
  const cut = (list, k) => { const n = k * 40, i = Math.floor(n); return [...list.slice(0, i + 1), ...(i < 40 ? [add(list[i], mul(sub(list[i + 1], list[i]), n - i))] : [])]; };
  let out = 0, home = 1, reps = 0, was = null, tip = 0, near = [0, 0];
  /** A short upright stroke right in front of the weight, in the weight's own plane, so from the side it stands where the weight really stops. */
  const stop = (k, o) => { const p = front(k); return line(some(10, (u) => [p[0] + 0.012, p[1] + mix(-0.085, 0.085, u), p[2]]), pressed(0.02, 0.15, 0.15), o); };
  return {
    clear() { out = 0; home = 1; reps = 0; was = null; tip = 0; near = [0, 0]; },
    draw({ k, back, by }, o) {
      if (was && was.back && !back) reps += 1; was = { k, back };
      if (back) home = Math.min(home, k); else out = Math.max(out, k);
      tip = out > 0.96 ? clamp(tip + by / 260) : 0;
      const fresh = (u, now, own) => (own && u <= now ? 1 : LEFT), list = [], a = cut(pts, out);
      list.push(line(a, (u) => (wide ? pressed(1, 0.09, 0.02)(u * out) * at(u * out) : pressed(BROAD, 0.12, 0.06)(u * out)), (u) => o * (reps ? fresh(u * out, k, !back) : back ? LEFT + 0.25 : 1)));
      if (tip) list.push(...head(pts, 0.085 * tip, BROAD * 0.8, o * (back ? LEFT + 0.25 : 1), flat));
      if (home < 0.98) { const b = cut([...beside].reverse(), 1 - home); list.push(line(b, THIN, (u) => o * (reps ? fresh(u * (1 - home), 1 - k, back) : back ? 1 : LEFT))); }
      if (front) { near = near.map((x, i) => clamp(x + (Math.abs(k - i) < 0.14 ? by : -by) / 220)); near.forEach((x, i) => x > 0.02 && list.push(stop(i, o * x))); }
      return { strokes: list, say: null };
    },
  };
}

/** A line on the floor from his front ankle to his back foot, a short stroke across each end; it is drawn while he stands. Then, at the bottom of the reps after it, the room under his back knee. */
function stance({ good }) {
  const { L, R } = good(0).joints, side = Math.max(L.ankle[2], R.ankle[2]) + 0.13, from = [L.ankle[0], 0.004, side], to = [R.ankle[0], 0.004, side], low = good(1).joints.R.knee, near = low[2] + 0.07, floor = [low[0], 0.004, near], knee = [low[0], low[1] - 0.058, near], word = [mix(from[0], to[0], 0.5), 0.004, side + 0.04];
  let t = 0, reps = 0, deep = 0, was = null; const tick = (p, half, way) => some(8, (u) => add(p, mul(way, mix(-half, half, u))));
  return {
    keep: () => [from, to, [word[0], -0.1, word[2]]],
    clear() { t = 0; reps = 0; deep = 0; was = null; },
    draw({ k, back, by }, o) {
      if (was && was.back && !back) reps += 1; was = { back }; t += by / 1000;
      if (!reps) {
        const u = smooth(0, DRAW, t - 0.15), ends = smooth(DRAW, DRAW + 0.2, t - 0.15), all = some(30, (v) => add(from, mul(sub(to, from), v * u)));
        return { strokes: u > 0.02 ? [line(all, pressed(LINE, 0.04, 0.04), o), line(tick(from, 0.07, [0, 0, 1]), LINE * 0.9, o * smooth(0, 0.1, u)), ...(ends ? [line(tick(to, 0.07, [0, 0, 1]), LINE * 0.9, o * ends)] : [])] : [], say: { at: word, text: 'one leg long', show: o * ends, under: true } };
      }
      deep = clamp(deep + (k > 0.82 ? 1 : -1) * (by / 220)); if (deep < 0.02) return { strokes: [], say: null };
      return { strokes: [line(tick(floor, 0.17, [1, 0, 0]), 0.02, o * deep), line(tick(knee, 0.13, [1, 0, 0]), 0.016, o * deep)], say: { at: [floor[0], 0, near + 0.03], text: 'knee just off the floor', show: o * deep, under: true } };
    },
  };
}

/** What there is to draw on a lift. back: from the weight's middle to the wall it writes on: away from the side he is seen from. */
export const DRAWN = {
  row: (o) => path({ ...o, back: [0, 0, -0.14] }),
  'split-squat': stance,
};

export function makeHand(ex, o) {
  const mark = DRAWN[ex]?.(o); if (!mark) return null; let show = 0;
  return {
    at({ k, back, by = 0, on = true }) {
      show = clamp(show + (on ? by / 200 : -by / 1000 / WIPE)); if (!on && !show) { mark.clear(); return { strokes: [], say: null }; }
      return mark.draw({ k, back, by }, on ? Math.max(show, 0.001) : show);
    },
    keep: () => mark.keep?.() ?? [],
    clear() { show = 0; mark.clear(); },
  };
}
