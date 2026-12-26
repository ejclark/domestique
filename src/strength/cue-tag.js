/**
 * The ring that goes with a guideline in a rest: on the part of the body it is about, while its words have the one line under the
 * floor (live-ui.js restFoot). The ring is the film's own where the lift names a part (teach.js partIn); a guideline that names none
 * gets one from its words. Drawn in the figure's own units. Pure: the same frame gives the same mark.
 */

/** The film's ring, as card.js draws it, and the size of ours. */
const RING = /<circle cx="([\d.-]+)" cy="([\d.-]+)" r="13" fill="none"[^>]*\/>/;
const RINGS = new RegExp(RING.source, 'g');
const R = 13;
const EASE_SEC = 0.35;

const mid = (p, q, u = 0.5) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
/** What a guideline is about, by its words: the first that fits. j: the figure's joints, as they lie in the picture. */
const PARTS = [
  [/^breathe/i, (j) => mid(j.shoulder, j.mid, 0.6)],
  [/thigh/i, (j) => mid(j.hip, j.near.knee, 0.6)],
  [/heel|shoe/i, (j) => j.near.heel],
  [/ankle/i, (j) => j.near.ankle],
  [/knee|shin/i, (j) => j.near.knee],
  [/forearm/i, (j) => mid(j.near.elbow, j.near.wrist)],
  [/elbow|\barms?\b/i, (j) => j.near.elbow],
  [/chest|rib/i, (j) => mid(j.shoulder, j.mid, 0.4)],
  [/shoulder/i, (j) => j.shoulder],
  [/\bhead|chin|\bears?\b/i, (j) => j.head],
  [/weight|bar\b|hand|palm|wrist|knuckle|dumbbell/i, (j) => j.near.wrist],
  [/hip|glute/i, (j) => j.hip],
  [/back|trunk|torso|belly|body|core|sitting|table|halfway/i, (j) => j.mid],
];
/** null: it is about the whole move, and has no ring. @param {string} say @param {object} j @returns {[number, number]|null} */
export const partFor = (say, j) => PARTS.find(([re]) => re.test(say))?.[1](j) ?? null;

/** A frame with its guideline's ring on it. @param {string} svg @param {string} say @param {object} j the figure's joints now @param {number} up seconds since the guideline came */
export function ringOn(svg, say, j, up) {
  const at = RING.test(svg) ? null : partFor(say, j);
  if (!at) return svg;
  const o = Math.min(1, Math.max(0, up / EASE_SEC)).toFixed(2);
  return svg.replace('</svg>', `<circle class="st-cue" cx="${at[0].toFixed(1)}" cy="${at[1].toFixed(1)}" r="${R}" fill="none" stroke="var(--mark-cyan,#22d3ee)" stroke-width="3" opacity="${o}"/></svg>`);
}

/** The frame with no ring: something else is being said, and a ring without its words is a riddle. */
export const noRing = (svg) => svg.replace(RINGS, '');
