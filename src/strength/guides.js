/**
 * Lines and angles to hold, for a lesson or a rest: never during a set, and one at a time. A dotted line says where
 * something should stay or arrive; a solid one says where the body is now, so the two lying on each other is "right".
 * The dots are cyan (the plan) and turn lime once the body is on them. Everything is read from the joints, so a
 * corrected drawing corrects its lines.
 *
 *   guidesOf(id) -> [{ at, say }]      at: 0..1, where in the rep to stop and show it
 *   scene / cardSvg(move, t, { guide: i, guideO })   draws the one, faded by guideO
 */
import { lerp2, sub, len } from './figure.js';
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
};

/** Each lift's lines, in the order they are taught. The 3D gym's table of pauses is the list both figures share. */
const GUIDES = {
  'goblet-squat': [{ kind: 'plumb', at: 0.5, say: 'Weight straight down, held at your chest' }, { kind: 'thigh', at: 1, say: 'Thighs level' }],
};

export const guidesOf = (id) => GUIDES[id] ?? [];
/** One guide as primitives; nothing for a lift with none. */
export const guideLines = (move, j, i, o = 1) => { const g = guidesOf(move.id)[i]; return g && o > 0 ? KINDS[g.kind](move, j, o) : []; };
