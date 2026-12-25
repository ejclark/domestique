/**
 * Lines and angles to hold, for a lesson or a rest: never during a set, and one at a time. A dotted line says where
 * something should stay or arrive; a solid one says where the body is now, so the two lying on each other is "right".
 * The dots are cyan (the plan) and turn lime once the body is on them. Everything is read from the joints, so a
 * corrected drawing corrects its lines.
 *
 *   guidesOf(id) -> [{ at, say, still }]   at: 0..1, where in the rep to stop and show it
 *   guideFor(id, still) -> i               the one for a lesson's still, or null
 *   scene / cardSvg(move, t, { guide: i, guideO })   draws the one, faded by guideO
 */
import { lerp2, add, sub, mul, len } from './figure.js';
import { jointsOf } from './card.js';

/** Dots keep this far from the middle of the head: a line never crosses the face. */
const FACE = 16;
/** A row of round dots from a to b. */
function dots(a, b, c, o, head, { gap = 6.4, r = 1.5, above = false } = {}) {
  const n = Math.max(Math.round(len(sub(b, a)) / gap), 1);
  return Array.from({ length: n + 1 }, (_, i) => ({ k: 'circle', at: lerp2(a, b, i / n), r, c, stroke: 'bg', sw: 0.9, ...(o < 1 ? { o } : {}) })).filter((p) => len(sub(p.at, head)) > (above ? 15.2 : FACE) && !(!above && p.at[1] < head[1] && Math.abs(p.at[0] - head[0]) < FACE)); // nor a stray end over it
}
const line = (pts, c, o, w = 2) => [{ k: 'line', pts, w: w + 2, c: 'bg', ...(o < 1 ? { o } : {}) }, { k: 'line', pts, w, c, ...(o < 1 ? { o } : {}) }];
/** Within this of the plan, in picture units, counts as on it (a picture unit is about a centimetre). */
const ON = 3;

const FAR = -1;
/** How far out from the ribs an upper arm belongs at the bottom of a press, and the T it should not reach, in degrees (technique-sheets/db-bench.js). */
const ZONE = [45, 70];
const T = 90;
const words = (lines, [x, y], c, more = {}) => lines.map((s, i) => ({ k: 'text', at: [x, y + i * 11], s, size: 9, c, anchor: 'middle', weight: 800, ...more }));
/** How far the back pad is up from level, at its hinge. */
function tilt(cam, { hinge, y, incline }, o) {
  const at = (deg, r) => cam.at([hinge + Math.cos((deg * Math.PI) / 180) * r, y - Math.sin((deg * Math.PI) / 180) * r, 16]);
  const fan = Array.from({ length: 7 }, (_, i) => at((incline * i) / 6, 40));
  const [x, low] = at(0, 34);
  return [{ k: 'poly', pts: [at(0, 0), ...fan], c: 'good', o: 0.42 * o, w: 0 }, ...line([at(0, 0), at(0, 48)], 'good', o, 1.6), ...line([at(incline, 0), at(incline, 48)], 'good', o, 1.6), ...words([`Bench ${incline}°`], [x + 6, low + 14], 'text', o < 1 ? { o } : {})];
}

/** What can be held. Each: (move, joints now, opacity) -> what to draw. */
const KINDS = {
  /** The weight stays on one upright line, from its highest to its lowest. */
  plumb(move, j, o) {
    const at = (t) => jointsOf(move, t).near.wrist;
    const [a, b] = [at(0), at(1)];
    const x = (a[0] + b[0]) / 2 + 2; // the handle hangs just outside the wrists
    const off = Math.abs(j.near.wrist[0] + 2 - x);
    const c = off <= ON ? 'lime' : 'cyan';
    return dots([x, Math.min(a[1], b[1]) - 14], [x, Math.max(a[1], b[1]) + 34], c, o, j.head);
  },
  /** The thigh comes down to a level line through the knee. */
  thigh(move, j, o) {
    const low = jointsOf(move, 1);
    const y = (low.hip[1] + low.near.knee[1]) / 2;
    const there = Math.abs(j.hip[1] - j.near.knee[1]) <= 8 && Math.abs(j.hip[1] - low.hip[1]) <= ON; // 8 over a thigh: within about 12 degrees of level
    const way = Math.sign(low.near.knee[0] - low.hip[0]);
    return [...dots([low.hip[0] - way * 26, y], [low.near.knee[0] + way * 26, y], there ? 'lime' : 'cyan', o, j.head), ...line([j.hip, j.near.knee], 'body', o)];
  },

  /** How far the upper arm stands out from the ribs: only a view that shows the elbow's width can (angled.js gives it: a camera, and the arms in space). */
  flare(move, j, shown, turned) {
    if (!turned) return [];
    const { cam, arm, low, pad } = turned;
    const [A, B] = [arm(FAR), low(FAR)]; // the far arm: nothing hangs in front of it. The plan is drawn where the arm comes down to, and stays put
    const unit3 = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const o = shown * Math.min(Math.max(1.6 - Math.hypot(...A.elbow.map((v, k) => v - B.elbow[k])) / 9, 0), 1); // it comes up as the arm arrives: on the way an upright arm would cross the red
    if (o < 0.02) return [];
    const end = jointsOf(move, 1);
    const up = unit3(B.elbow.map((v, i) => v - B.shoulder[i]));
    const ribs = unit3([end.hip[0] - end.shoulder[0], end.hip[1] - end.shoulder[1], 0]);
    const cos = up.reduce((s, v, i) => s + v * ribs[i], 0);
    const out = unit3(up.map((v, i) => v - ribs[i] * cos)); // square to the ribs, in the plane the two make
    const at = (deg, r) => { const a = (deg * Math.PI) / 180; return cam.at(B.shoulder.map((v, i) => v + (ribs[i] * Math.cos(a) + out[i] * Math.sin(a)) * r)); };
    const fan = (from, to, r) => [at(0, 0), ...Array.from({ length: 9 }, (_, i) => at(from + ((to - from) * i) / 8, r))];
    const fade = o < 1 ? { o } : {};
    const tip = at(ZONE[0], 46);
    return [
      { k: 'poly', pts: fan(...ZONE, 46), c: 'good', o: 0.42 * o, w: 0 }, ...ZONE.flatMap((d) => line([at(d, 0), at(d, 46)], 'good', o, 1.6)),
      ...line([at(T, 0), at(T, 48)], 'risk', o, 3),
      ...dots(at(0, 0), at(0, 46), 'body', o, cam.at([...j.head, 0])),
      ...line([cam.at(A.shoulder), cam.at(A.elbow)], 'body', o, 3),
      ...words(['Halfway out', `${ZONE[0]} to ${ZONE[1]}°`], [4, tip[1] - 4], 'text', { ...fade, anchor: 'start' }),
      ...(pad.incline ? tilt(cam, pad, o) : []),
    ];
  },
  /** The arms finish straight up over the shoulders. */
  over(move, j, o, turned) {
    const c = Math.abs(j.near.wrist[1] - jointsOf(move, 0).near.wrist[1]) <= ON ? 'lime' : 'cyan';
    if (!turned) return dots(j.shoulder, add(j.shoulder, [0, -72]), c, o, j.head, { above: true });
    const S = turned.arm(-1).shoulder; // the far arm: in clear view
    return dots(turned.cam.at(S), turned.cam.at([S[0], S[1] - 72, S[2]]), c, o, turned.cam.at([...j.head, 0]));
  },
  /** One straight line from the hips to the shoulders. */
  back(move, j, o) {
    const along = sub(j.shoulder, j.hip);
    const bend = Math.abs(along[0] * (j.mid[1] - j.hip[1]) - along[1] * (j.mid[0] - j.hip[0])) / len(along);
    const c = bend <= ON ? 'lime' : 'cyan';
    return [...dots(sub(j.hip, mul(along, 0.35)), add(j.shoulder, mul(along, 0.1)), c, o, j.head)];
  },
  /** The way the elbow goes, to where it ends. */
  elbow(move, j, o) {
    const at = Array.from({ length: 9 }, (_, i) => jointsOf(move, i / 8).near.elbow);
    const end = at.at(-1);
    const c = len(sub(j.near.elbow, end)) <= ON ? 'lime' : 'cyan';
    const way = at.slice(1).flatMap((p, i) => dots(at[i], p, c, o, j.head).slice(1));
    return [...way, { k: 'circle', at: end, r: 5, c: 'none', stroke: c, sw: 2.2, ...(o < 1 ? { o } : {}) }, { k: 'circle', at: j.near.elbow, r: 2.6, c, stroke: 'bg', sw: 1.4, ...(o < 1 ? { o } : {}) }];
  },
  /** Parts of the body that belong on one straight line (its first and last point make the line). */
  line(move, j, o, _turned, { through, near = 12 }) {
    const p = through.map((n) => (['hip', 'shoulder'].includes(n) ? j[n] : j.near[n]));
    const along = sub(p.at(-1), p[0]);
    const off = Math.max(...p.slice(1, -1).map((q) => Math.abs(along[0] * (q[1] - p[0][1]) - along[1] * (q[0] - p[0][0])) / len(along)));
    return [...dots(sub(p[0], mul(along, 0.12)), add(p.at(-1), mul(along, 0.12)), off <= near ? 'lime' : 'cyan', o, j.head), ...line(p, 'body', o)];
  },
  /** The forearm stands straight up: hand over elbow. */
  stack(move, j, o) {
    const { elbow, wrist } = j.near;
    const c = Math.abs(elbow[0] - wrist[0]) <= ON * 1.5 ? 'lime' : 'cyan';
    return [...dots(add(elbow, [0, 14]), [elbow[0], Math.min(wrist[1], elbow[1] - 20) - 16], c, o, j.head), ...line([elbow, wrist], 'body', o)];
  },
  /** Both arms come up level with the shoulders, seen from the front. */
  wide(move, j, o) {
    const c = Math.abs((j.near.elbow[1] + j.far.elbow[1]) / 2 - j.shoulder[1]) <= ON * 2 ? 'lime' : 'cyan';
    return ['near', 'far'].flatMap((s) => { const way = Math.sign(j[s].wrist[0] - j.shoulder[0]); return dots([j.shoulder[0] + way * 17, j.shoulder[1]], [j.shoulder[0] + way * 78, j.shoulder[1]], c, o, j.head); });
  },
  /** One part keeps to a line it had at the start: a thigh that waits, an upper arm that stays up. */
  still(move, j, o, _turned, { from, to, past = 26, side = 'near' }) {
    const pick = (q, n) => (['hip', 'shoulder'].includes(n) ? q[n] : q[side][n]);
    const rest = jointsOf(move, 0);
    const [a, b] = [pick(rest, from), pick(rest, to)];
    const d = mul(sub(b, a), 1 / len(sub(b, a)));
    const c = len(sub(pick(j, to), b)) <= ON * 1.5 ? 'lime' : 'cyan';
    return [...dots(a, add(b, mul(d, past)), c, o, j.head, { above: true }), ...line([pick(j, from), pick(j, to)], 'body', o)];
  },
  /** The upper arm hangs still; only the forearm moves. */
  hang(move, j, o) {
    const rest = jointsOf(move, 0);
    const c = len(sub(j.near.elbow, rest.near.elbow)) <= ON ? 'lime' : 'cyan';
    return [...dots(add(rest.shoulder, [0, -4]), add(rest.near.elbow, [0, 40]), c, o, j.head), ...line([j.shoulder, j.near.elbow], 'body', o)];
  },
};

const LEVEL = { kind: 'thigh', at: 1, still: 'bottom', say: 'Thighs level with the floor' };
const PRESS = [{ kind: 'flare', at: 1, still: 'bottom', say: 'Elbows halfway out' }, { kind: 'over', at: 0, still: 'up', say: 'Finish over your shoulders' }];
const each = (ids, g) => Object.fromEntries(ids.map((id) => [id, [g]]));
/** Each lift's lines, in the order they are taught. still: the lesson's picture each belongs to (teaching/). The 3D gym's table of pauses is the list both figures share. */
const GUIDES = {
  'goblet-squat': [{ kind: 'plumb', at: 0.5, still: 'up', say: 'Weight stays on your chest' }, LEVEL],
  'bodyweight-squat': [LEVEL],
  'db-squat': [LEVEL],
  'db-bench': PRESS,
  'incline-press': PRESS,
  row: [{ kind: 'back', at: 0, still: 'start', say: 'Back flat as the bench' }, { kind: 'elbow', at: 1, still: 'top', say: 'Elbow to your back pocket' }],
  ...each(['curl', 'ez-curl', 'hammer-curl', 'incline-curl', 'band-curl'], { kind: 'hang', at: 0.5, still: 'down', say: 'Only your forearms move' }),
  'ez-reverse-curl': [{ kind: 'hang', at: 0.5, still: 'top', say: 'Only your forearms move' }],
  ...each(['split-squat', 'reverse-lunge', 'rfe-split-squat', 'rfe-1half'], { kind: 'thigh', at: 1, still: 'bottom', say: 'Front thigh level with the floor' }),
  ...each(['rdl', 'ez-rdl', 'sl-rdl'], { kind: 'back', at: 1, still: 'bottom', say: 'Hips to head in one line' }),
  'ez-row': [{ kind: 'back', at: 1, still: 'down', say: 'Keep your back flat' }],
  'cs-row': [{ kind: 'elbow', at: 1, still: 'top', say: 'Elbows back past your ribs' }],
  'band-row': [{ kind: 'elbow', at: 1, still: 'top', say: 'Elbows back past your ribs' }],
  ...each(['ohp', 'seated-ohp', 'ez-ohp'], { kind: 'stack', at: 0, still: 'start', say: 'Hands straight above elbows' }),
  ...each(['lateral-raise', 'band-lateral-raise'], { kind: 'wide', at: 1, still: 'top', say: 'Stop at shoulder height' }),
  ...each(['ez-hip-thrust', 'db-hip-thrust', 'glute-bridge'], { kind: 'line', through: ['shoulder', 'hip', 'knee'], near: 9, at: 1, still: 'top', say: 'Shoulders to knees in one line' }),
  'push-up': [{ kind: 'line', through: ['shoulder', 'hip', 'ankle'], near: 9, at: 0.5, still: 'up', say: 'Shoulders to heels in one line' }],
  ...each(['calf-raise', 'calf-raise-bw'], { kind: 'line', through: ['hip', 'knee', 'ankle'], near: 4, at: 1, still: 'top', say: 'Knee stays straight' }),
  triceps: [{ kind: 'still', from: 'shoulder', to: 'elbow', at: 1, still: 'bottom', say: 'Upper arms stay still' }],
  'skull-crusher': [{ kind: 'still', from: 'shoulder', to: 'elbow', at: 1, still: 'up', say: 'Upper arms stay still' }],
  'preacher-curl': [{ kind: 'still', from: 'shoulder', to: 'elbow', past: 14, at: 0.5, still: 'down', say: 'Upper arms stay on the pad' }],
  'leg-extension': [{ kind: 'still', from: 'hip', to: 'knee', at: 1, still: 0.5, say: 'Thigh stays on the seat' }],
  'leg-curl': [{ kind: 'still', from: 'shoulder', to: 'hip', at: 1, still: 0.5, say: 'Hips stay on the pad' }],
  ...each(['close-press', 'floor-press', 'ez-floor-press'], { kind: 'over', at: 0, still: 'up', say: 'Finish over your shoulders' }),
  'rear-delt-fly': [{ kind: 'wide', at: 1, still: 'top', say: 'Arms out in a T' }],
  kickback: [{ kind: 'still', from: 'shoulder', to: 'elbow', past: 14, at: 1, still: 'top', say: 'Upper arm along your ribs' }],
  'dead-bug': [{ kind: 'still', from: 'hip', to: 'knee', side: 'far', at: 1, still: 'bottom', say: 'This thigh waits straight up' }],
};

export const guidesOf = (id) => GUIDES[id] ?? [];
/** The line that goes with a lesson's still, by its place (`at` in teaching/): its number for `guide`, or null. */
export const guideFor = (id, still) => { const i = guidesOf(id).findIndex((g) => g.still === still); return i < 0 ? null : i; };
/** One guide as primitives; nothing for a lift with none. turned: for the view turned toward the feet, its camera and arms. */
export const guideLines = (move, j, i, o = 1, turned = null) => { const g = guidesOf(move.id)[i]; return g && o > 0 ? KINDS[g.kind](move, j, o, turned, g) : []; };
