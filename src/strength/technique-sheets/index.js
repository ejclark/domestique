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
 *     backing  the best thing it rests on: 'growth', 'injury', 'load', 'activity', 'motion' (see sources.js), 'coaching',
 *              or 'ours' (our own judgement: no source gives a number)
 *     src      source ids, here or in ../teaching/. A 'joint' check needs two, from two places, or says why not in `one`
 *   dont     what the Don't card must show: the fault itself, as { measure, min?, max?, side? }
 *   views    main and, only where one view hides something that matters, a second: { view, at, shows, why }
 *   differ   where good sources disagree, and whom we follow
 *   honest   what nobody has shown
 *   ask      "what if I do it differently?", answered: see questions.js
 *   map      muscles and parts under load: see questions.js
 */
import dbBench from './db-bench.js';
import { SHEET_SOURCES } from './sources.js';
import { SOURCES as TEACHING } from '../teaching/index.js';

export const SHEETS = Object.fromEntries([dbBench].map((s) => [s.id, s]));
export const SOURCES = { ...TEACHING, ...SHEET_SOURCES };
/** Lifts still waiting for a sheet. Only ever shorter: a new lift comes with its sheet. */
export const WAITING = [
  'band-curl', 'band-lateral-raise', 'band-pull-apart', 'band-row', 'bodyweight-squat', 'calf-raise-bw',
  'calf-raise', 'close-press', 'cs-row', 'curl', 'db-hip-thrust', 'dead-bug', 'ez-curl', 'ez-floor-press',
  'ez-ohp', 'ez-hip-thrust', 'ez-rdl', 'ez-reverse-curl', 'ez-row', 'face-pull', 'floor-press', 'glute-bridge',
  'hammer-curl', 'incline-curl', 'incline-press', 'kickback', 'lateral-raise', 'lean-lateral-raise', 'leg-curl',
  'leg-extension', 'ohp', 'preacher-curl', 'push-up', 'rdl', 'rear-delt-fly', 'reverse-crunch', 'reverse-lunge',
  'rfe-1half', 'rfe-split-squat', 'row', 'seated-ohp', 'skull-crusher', 'sl-rdl', 'split-squat', 'triceps',
  'goblet-squat',
];
