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
function dots(a, b, c, o, head, gap = 6.4, r = 1.5) {
  const n = Math.max(Math.round(len(sub(b, a)) / gap), 1);
  return Array.from({ length: n + 1 }, (_, i) => ({ k: 'circle', at: lerp2(a, b, i / n), r, c, stroke: 'bg', sw: 0.9, ...(o < 1 ? { o } : {}) })).filter((p) => len(sub(p.at, head)) > FACE && !(p.at[1] < head[1] && Math.abs(p.at[0] - head[0]) < FACE)); // nor a stray end over it
}
const line = (pts, c, o, w = 2) => [{ k: 'line', pts, w: w + 2, c: 'bg', ...(o < 1 ? { o } : {}) }, { k: 'line', pts, w, c, ...(o < 1 ? { o } : {}) }];
/** Within this of the plan, in picture units, counts as on it (a picture unit is about a centimetre). */
const ON = 3;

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
    const there = Math.abs(j.hip[1] - j.near.knee[1]) <= ON * 2 && Math.abs(j.hip[1] - low.hip[1]) <= ON;
    const way = Math.sign(low.near.knee[0] - low.hip[0]);
    return [...dots([low.hip[0] - way * 26, y], [low.near.knee[0] + way * 26, y], there ? 'lime' : 'cyan', o, j.head), ...line([j.hip, j.near.knee], 'body', o)];
  },

  /** How far the upper arm stands out from the ribs: only a view that shows the elbow's width can (angled.js gives it: a camera, and the arms in space). */
  flare(move, j, o, turned) {
    if (!turned) return [];
    const { cam, arm } = turned;
    const side = -1; // the far arm: nothing hangs in front of it
    const A = arm(side);
    const unit3 = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const up = unit3(A.elbow.map((v, i) => v - A.shoulder[i]));
    const ribs = unit3([j.hip[0] - j.shoulder[0], j.hip[1] - j.shoulder[1], 0]);
    const cos = up.reduce((s, v, i) => s + v * ribs[i], 0);
    const angle = Math.acos(cos);
    const out = unit3(up.map((v, i) => v - ribs[i] * cos)); // square to the ribs, in the plane the two make
    const at = (a, r) => cam.at(A.shoulder.map((v, i) => v + (ribs[i] * Math.cos(a) + out[i] * Math.sin(a)) * r));
    const deep = Math.abs(j.near.wrist[1] - jointsOf(move, 1).near.wrist[1]) <= ON;
    const c = deep ? 'lime' : 'cyan';
    const head = cam.at([...j.head, 0]);
    const arc = Array.from({ length: 13 }, (_, i) => at((angle * i) / 12, 21));
    return [...dots(at(0, 0), at(0, 46), c, o, head), ...line([at(angle, 0), at(angle, 30)], 'body', o), ...line(arc, c, o, 2.4)];
  },
  /** The arms finish straight up over the shoulders. */
  over(move, j, o, turned) {
    const c = Math.abs(j.near.wrist[1] - jointsOf(move, 0).near.wrist[1]) <= ON ? 'lime' : 'cyan';
    if (!turned) return dots(j.shoulder, add(j.shoulder, [0, -72]), c, o, j.head);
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
  /** The upper arm hangs still; only the forearm moves. */
  hang(move, j, o) {
    const rest = jointsOf(move, 0);
    const c = len(sub(j.near.elbow, rest.near.elbow)) <= ON ? 'lime' : 'cyan';
    return [...dots(add(rest.shoulder, [0, -4]), add(rest.near.elbow, [0, 40]), c, o, j.head), ...line([j.shoulder, j.near.elbow], 'body', o)];
  },
};

const LEVEL = { kind: 'thigh', at: 1, still: 'bottom', say: 'Thighs level with the floor' };
const PRESS = [{ kind: 'flare', at: 1, still: 'bottom', say: 'Elbows halfway out' }, { kind: 'over', at: 0, still: 'up', say: 'Finish over your shoulders' }];
/** Each lift's lines, in the order they are taught. still: the lesson's picture each belongs to (teaching/). The 3D gym's table of pauses is the list both figures share. */
const GUIDES = {
  'goblet-squat': [{ kind: 'plumb', at: 0.5, still: 'up', say: 'Weight stays on your chest' }, LEVEL],
  'bodyweight-squat': [LEVEL],
  'db-squat': [LEVEL],
  'db-bench': PRESS,
  'incline-press': PRESS,
  row: [{ kind: 'back', at: 0, still: 'start', say: 'Back flat as the bench' }, { kind: 'elbow', at: 1, still: 'top', say: 'Elbow to your back pocket' }],
  curl: [{ kind: 'hang', at: 0.5, still: 'down', say: 'Only your forearms move' }],
};

export const guidesOf = (id) => GUIDES[id] ?? [];
/** The line that goes with a lesson's still, by its place (`at` in teaching/): its number for `guide`, or null. */
export const guideFor = (id, still) => { const i = guidesOf(id).findIndex((g) => g.still === still); return i < 0 ? null : i; };
/** One guide as primitives; nothing for a lift with none. turned: for the view turned toward the feet, its camera and arms. */
export const guideLines = (move, j, i, o = 1, turned = null) => { const g = guidesOf(move.id)[i]; return g && o > 0 ? KINDS[g.kind](move, j, o, turned) : []; };
