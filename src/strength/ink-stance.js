/**
 * The angle a side view hides: feet and knees from the front, one still in a
 * panel, shown at set-up for squats and hinges. A squat shows its bottom (knees
 * out over the toes); a hinge shows feet under the hips. Built as front-view
 * joints (figure-views.js frontJoints' shape), because a deep knee comes toward
 * you and out, which its straight-legged poses can't say.
 */
import { FLOOR } from './figure.js';
import { frontInk } from './ink-front.js';

/** Which stance a lift is set up in, and the words for it (each from the lift's own set-up words). */
export const STANCES = {
  'bodyweight-squat': { stance: 'squat', words: ['Feet wide,', 'knees over toes'] },
  'goblet-squat': { stance: 'squat', words: ['Feet wide,', 'knees over toes'] },
  rdl: { stance: 'hinge', words: ['Feet under hips'] },
  'ez-rdl': { stance: 'hinge', words: ['Feet under hips'] },
};

const M = 100; // the middle of the picture
/** One side's leg and arm: s = +1 the right of the picture. */
const limb = (s, { hip, knee, foot, turn, shoulder, elbow, wrist }) => {
  const at = ([x, y]) => [M + s * x, y];
  const ankle = at([foot, 177]);
  return { hip: at(hip), knee: at(knee), ankle, toe: [ankle[0] + s * turn, 179], heel: [ankle[0] - s * 2, 177], shoulder: at(shoulder), elbow: at(elbow), wrist: at(wrist), ahead: false };
};
const POSES = {
  // hips level with the knees; each knee out as far as its foot points; hands together ahead of the chest
  squat: { hipY: 141, shoulderY: 99, headY: 82, leg: { hip: [10, 141], knee: [27, 143], foot: 23, turn: 7, shoulder: [15, 99], elbow: [19, 121], wrist: [5, 112] } },
  // standing tall, feet hip-width, hands in front of the thighs
  hinge: { hipY: 98, shoulderY: 50, headY: 35, leg: { hip: [10, 98], knee: [10.5, 138], foot: 10.5, turn: 3, shoulder: [15, 50], elbow: [19, 78], wrist: [15, 104] } },
};

/** The stance's joints, facing you. */
export function stanceJoints(name) {
  const p = POSES[name];
  return { view: 'front', face: 1, hip: [M, p.hipY], mid: [M, (p.hipY + p.shoulderY) / 2], shoulder: [M, p.shoulderY], head: [M, p.headY], near: limb(1, p.leg), far: limb(-1, p.leg) };
}

/**
 * The panel for a lift, its top left at [x, y] (w wide, h high), or [] for a
 * lift with no stance to show. A dashed drop runs from each knee (a hinge:
 * each hip) straight down to the foot under it: the line to match.
 */
export function stancePanel(id, [x, y], { w = 68, h = 86 } = {}) {
  const told = STANCES[id];
  if (!told) return [];
  const j = stanceJoints(told.stance);
  const squat = told.stance === 'squat';
  const f = frontInk(j, { grip: 'open' });
  const lines = told.words.length;
  const top = squat ? 68 : 22;
  const k = (h - 6 - lines * 9) / (FLOOR + 3 - top);
  const T = ([a, b]) => [x + w / 2 + (a - M) * k, y + 3 + (b - top) * k];
  const drops = ['far', 'near'].map((s) => ({ k: 'line', pts: squat ? [j[s].knee, [j[s].knee[0], j[s].toe[1]]] : [j[s].hip, j[s].ankle], w: 3.2, c: 'cyan', dash: [6, 4] }));
  const P = [...f.farLeg, ...f.trunk, ...f.nearArm, ...drops];
  const small = P.map((p) => ({ ...p, ...(p.pts ? { pts: p.pts.map(T) } : {}), ...(p.at ? { at: T(p.at) } : {}), ...(p.a ? { a: T(p.a), b: T(p.b) } : {}), ...(p.w ? { w: p.w * k } : {}), ...(p.r ? { r: p.r * k } : {}), ...(p.sw ? { sw: p.sw * k } : {}), ...(p.dash ? { dash: p.dash.map((d) => d * k) } : {}) }));
  return [
    { k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
    { k: 'line', pts: [T([M - 46, FLOOR]), T([M + 46, FLOOR])], w: 1, c: 'rule' },
    ...small,
    ...told.words.map((s, i) => ({ k: 'text', at: [x + w / 2, y + h - 4 - (lines - 1 - i) * 9], s, size: 8, c: 'text', anchor: 'middle', weight: 800 })),
  ];
}

const SIZE = { w: 68, h: 86 };
/** The panel in the emptiest of the four corners of a picture (prims: all that is drawn already, a close-up included). */
export function placeStance(id, prims) {
  if (!STANCES[id]) return [];
  const pts = prims.flatMap((p) => [...(p.pts ?? []), ...(p.a ? [p.a, p.b] : []), ...(p.k === 'circle' ? [-1, 0, 1].map((s) => [p.at[0] + s * p.r, p.at[1]]) : []), ...(p.k === 'text' ? [p.at] : [])]);
  const gap = ([x, y]) => Math.min(...pts.map(([a, b]) => Math.hypot(Math.max(x - a, 0, a - x - SIZE.w), Math.max(y - b, 0, b - y - SIZE.h))));
  const spot = [[5, 20], [127, 20], [5, 92], [127, 92]].reduce((best, s) => (gap(s) > gap(best) + 0.5 ? s : best));
  return stancePanel(id, spot, SIZE);
}
