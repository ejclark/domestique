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
 * And from benches.js: bench, how its back pad and seat are set.
 *
 * And from ask/<lift>.js (from: a close relative whose answers hold here too):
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
import bandCurl from './band-curl.js';
import bandLateralRaise from './band-lateral-raise.js';
import bandPullApart from './band-pull-apart.js';
import bandRow from './band-row.js';
import bodyweightSquat from './bodyweight-squat.js';
import calfRaise from './calf-raise.js';
import calfRaiseBw from './calf-raise-bw.js';
import chinUp from './chin-up.js';
import closePress from './close-press.js';
import csRow from './cs-row.js';
import curl from './curl.js';
import dbBench from './db-bench.js';
import dbHipThrust from './db-hip-thrust.js';
import dbSquat from './db-squat.js';
import deadBug from './dead-bug.js';
import ezCurl from './ez-curl.js';
import ezHipThrust from './ez-hip-thrust.js';
import ezRdl from './ez-rdl.js';
import ezReverseCurl from './ez-reverse-curl.js';
import ezRow from './ez-row.js';
import facePull from './face-pull.js';
import gluteBridge from './glute-bridge.js';
import gobletSquat from './goblet-squat.js';
import hammerCurl from './hammer-curl.js';
import inclineCurl from './incline-curl.js';
import inclinePress from './incline-press.js';
import kickback from './kickback.js';
import lateralRaise from './lateral-raise.js';
import leanLateralRaise from './lean-lateral-raise.js';
import legCurl from './leg-curl.js';
import legExtension from './leg-extension.js';
import preacherCurl from './preacher-curl.js';
import pullUp from './pull-up.js';
import rdl from './rdl.js';
import rearDeltFly from './rear-delt-fly.js';
import reverseCrunch from './reverse-crunch.js';
import reverseLunge from './reverse-lunge.js';
import rfe1half from './rfe-1half.js';
import rfeSplitSquat from './rfe-split-squat.js';
import row from './row.js';
import skullCrusher from './skull-crusher.js';
import slRdl from './sl-rdl.js';
import splitSquat from './split-squat.js';
import triceps from './triceps.js';
import * as ASK from './ask/index.js';
import { BENCHES } from './benches.js';

export { SOURCES } from './sources/index.js';
const LIST = [
  bandCurl, bandLateralRaise, bandPullApart, bandRow, bodyweightSquat, calfRaise, calfRaiseBw, closePress, csRow, curl,
  dbBench, dbHipThrust, dbSquat, deadBug, ezCurl, ezHipThrust, ezRdl, ezReverseCurl, ezRow, facePull, gluteBridge, gobletSquat, chinUp, pullUp,
  hammerCurl, inclineCurl, inclinePress, kickback, lateralRaise, leanLateralRaise, legCurl, legExtension, preacherCurl,
  rdl, rearDeltFly, reverseCrunch, reverseLunge, rfe1half, rfeSplitSquat, row, skullCrusher, slRdl, splitSquat, triceps,
];
const askOf = (id) => ASK[id.replace(/-(\w)/g, (_, c) => c.toUpperCase())];
/** A lift's answers with those of the lift it takes after (from). */
const asked = (id) => { const a = askOf(id); return a.from ? [...asked(a.from), ...a.ask] : a.ask; };
export const SHEETS = Object.fromEntries(LIST.map((s) => [s.id, { ...s, bench: BENCHES[s.id], map: askOf(s.id).map, own: askOf(s.id).ask, ask: asked(s.id) }]));
/** Lifts still waiting for a sheet. Only ever shorter: a new lift comes with its sheet. */
export const WAITING = [
  'ez-floor-press', 'ez-ohp', 'floor-press', 'ohp', 'push-up', 'seated-ohp',
];
