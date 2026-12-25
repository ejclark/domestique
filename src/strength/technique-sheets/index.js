/**
 * Technique sheets: what each lift has to look like, as numbers a test can hold the drawing to. Data only.
 * test/strength/technique-truth.test.js measures every drawing against its sheet on every push (ADR 0087); a lift with
 * no sheet fails too. General technique, not medical advice.
 *
 * One sheet:
 *   job      what the lift is for, in a line
 *   phases   in, start, lowering, bottom, up, end, out, in words (a lift that starts low: in, start, up, top, lowering, end, out)
 *   hold     how the hands hold the weight, as grips.js names it
 *   checks   what must be true, each { at, measure, min?, max?, aim?, side?, guards, part, fault, why, backing, src }
 *     at       a moment of the rep, 0 (Start) to 1 (the far end), a stretch of it [from, to], or a card's id ('setup-2')
 *     measure  a reading of test/strength/technique-measure.js; min and max are what we accept, aim is what to draw
 *     side     'near', 'far' or both when left out
 *     guards   'joint' (it keeps a joint, a tendon or the face out of trouble), 'muscle' (it keeps the work on the muscle
 *              the lift is for) or 'both'
 *     backing  the best thing it rests on, as sources/index.js names the kinds, or 'ours' (our own judgement)
 *     src      source ids, here or in ../teaching/. A 'joint' check needs two, from two places, or says why not in `one`
 *   dont     what the Don't card must show: the fault itself, as { measure, min?, max?, side? }
 *   views    main and, only where one view hides something that matters, a second: { view, at, shows, why }
 *   differ   where good sources disagree, and whom we follow
 *   honest   what nobody has shown
 *
 * And from ask/<lift>.js:
 *   ask      "What if I do it differently?", one thing changed at a time: { ask, change, gains, loses, strain, job, sure,
 *            did, show, answer, src }
 *     gains, loses  muscles that work more or less;  strain  { part: 'more' | 'less' }
 *     job      does the lift still do its job: 'better' | 'same' | 'worse'
 *     sure     the kind of evidence it rests on (sources/index.js), or 'none'
 *     did      what the answer became: 'check:<measure>' (in this sheet), 'view', 'words' or 'nothing'
 *     show     would it change what the lifter does? If not it stays off his screen
 *   map      what the lift works and what it loads: { main, helpers, steady (holds still), load: [{ part, when, how, src }],
 *            src (what backs the main muscles, when a study shows them growing) }
 */
import squat from './bodyweight-squat.js';
import curl from './curl.js';
import bench from './db-bench.js';
import incline from './incline-press.js';
import row from './row.js';
import * as ASK from './ask/index.js';

export { SOURCES } from './sources/index.js';
export const SHEETS = Object.fromEntries([squat, curl, bench, incline, row].map((s) => [s.id, { ...s, ...ASK[s.id.replace(/-(\w)/g, (_, c) => c.toUpperCase())] }]));
/** Lifts still waiting for a sheet. Only ever shorter: a new lift comes with its sheet. */
export const WAITING = [
  'band-curl', 'band-lateral-raise', 'band-pull-apart', 'band-row', 'calf-raise-bw',
  'calf-raise', 'close-press', 'cs-row', 'db-hip-thrust', 'dead-bug', 'ez-curl', 'ez-floor-press',
  'ez-ohp', 'ez-hip-thrust', 'ez-rdl', 'ez-reverse-curl', 'ez-row', 'face-pull', 'floor-press', 'glute-bridge',
  'hammer-curl', 'incline-curl', 'kickback', 'lateral-raise', 'lean-lateral-raise', 'leg-curl',
  'leg-extension', 'ohp', 'preacher-curl', 'push-up', 'rdl', 'rear-delt-fly', 'reverse-crunch', 'reverse-lunge',
  'rfe-1half', 'rfe-split-squat', 'seated-ohp', 'skull-crusher', 'sl-rdl', 'split-squat', 'triceps',
  'goblet-squat',
];
