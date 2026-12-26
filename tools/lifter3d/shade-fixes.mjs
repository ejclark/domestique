/**
 * What the count behind the 3D lifter's colors (shades.mjs) had wrong, put right on the way in, so writing shades.js again keeps it.
 * One rule for all of them: light where he should feel it, not everything that works. A muscle that helps and is also the usual wrong place
 * braces (0.2: it tightens and takes no color), and so does one the lift hardly trains.
 *   lifts  every lift that shares the reason; parts: { part: how strongly }; why; src: a source id of technique-sheets/sources
 */
export const FIXES = [
  { lifts: ['row', 'cs-row', 'ez-row', 'band-row'], parts: { 'traps-upper': 0.2 }, why: 'With the elbow close the upper traps are at 16% of their most, the lats at 48. Felt on top of the shoulder, a row is being shrugged.', src: ['youdas-strap-rows'] },
  { lifts: ['lateral-raise', 'band-lateral-raise', 'lean-lateral-raise'], parts: { 'traps-upper': 0.2, 'traps-lower': 0.2 }, why: 'They turn the shoulder blade, about evenly when the arm goes up a little in front. Felt there or in the neck, a raise is too heavy or shrugged. The lower ones were not in the count at all.', src: ['coratella-raises'] },
  { lifts: ['db-bench', 'incline-press', 'floor-press', 'ez-floor-press', 'push-up', 'close-press'], parts: { 'triceps-long': 0.2 }, why: 'It crosses two joints, and in a press one end shortens while the other lengthens: the bench grew it about 2%, lying extensions 18.', src: ['press-vs-extension-growth'] },
  { lifts: ['leg-curl'], parts: { 'calf-inner': 0.2, 'calf-outer': 0.2 }, why: 'The calf can help bend the knee, and it is also where a curl goes wrong: the coach answers a calf feeling with a cue. Picture and coach have to agree.', src: ['leg-curl-gastroc'] },
  { lifts: ['rdl', 'ez-rdl', 'sl-rdl'], parts: { adductors: 0.5 }, why: 'With the hip well bent the big inner thigh muscle straightens it, nearly like the buttock. Measured in squats, not in a hinge; that it holds here is our reading of a bone model.', src: ['adductor-hip'] },
  { lifts: ['split-squat', 'reverse-lunge'], parts: Object.fromEntries(['ham-outer-long', 'ham-outer-short', 'ham-inner-round', 'ham-inner-flat'].map((p) => [p, 0.2])), why: 'The back of the front thigh was at about 20% of its most, and it hardly changes length. A judgement: a study with a barbell found more. With the back foot raised it works harder, so those stay.', src: ['dumbbell-side', 'split-vs-back'] },
];
/** The count with those put right. @param {Record<string, {shades: Record<string, number>}>} lifts */
export function fixed(lifts) {
  const out = structuredClone(lifts);
  for (const f of FIXES) for (const id of f.lifts) { if (!out[id]) throw new Error(`no lift called ${id}`); Object.assign(out[id].shades, f.parts); }
  return out;
}
