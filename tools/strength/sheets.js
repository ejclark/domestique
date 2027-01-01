/**
 * All technique sheets at once, for our tools and tests; the app opens the one it needs (src/strength/ask-lift.js).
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
import bandCurl from '../../src/strength/technique-sheets/band-curl.js';
import bandLateralRaise from '../../src/strength/technique-sheets/band-lateral-raise.js';
import bandPullApart from '../../src/strength/technique-sheets/band-pull-apart.js';
import bandRow from '../../src/strength/technique-sheets/band-row.js';
import bodyweightSquat from '../../src/strength/technique-sheets/bodyweight-squat.js';
import calfRaise from '../../src/strength/technique-sheets/calf-raise.js';
import calfRaiseBw from '../../src/strength/technique-sheets/calf-raise-bw.js';
import chinUp from '../../src/strength/technique-sheets/chin-up.js';
import closePress from '../../src/strength/technique-sheets/close-press.js';
import csRow from '../../src/strength/technique-sheets/cs-row.js';
import curl from '../../src/strength/technique-sheets/curl.js';
import dbBench from '../../src/strength/technique-sheets/db-bench.js';
import dbHipThrust from '../../src/strength/technique-sheets/db-hip-thrust.js';
import dbSquat from '../../src/strength/technique-sheets/db-squat.js';
import deadBug from '../../src/strength/technique-sheets/dead-bug.js';
import ezCurl from '../../src/strength/technique-sheets/ez-curl.js';
import ezHipThrust from '../../src/strength/technique-sheets/ez-hip-thrust.js';
import ezRdl from '../../src/strength/technique-sheets/ez-rdl.js';
import ezReverseCurl from '../../src/strength/technique-sheets/ez-reverse-curl.js';
import ezRow from '../../src/strength/technique-sheets/ez-row.js';
import facePull from '../../src/strength/technique-sheets/face-pull.js';
import gluteBridge from '../../src/strength/technique-sheets/glute-bridge.js';
import gobletSquat from '../../src/strength/technique-sheets/goblet-squat.js';
import hammerCurl from '../../src/strength/technique-sheets/hammer-curl.js';
import inclineCurl from '../../src/strength/technique-sheets/incline-curl.js';
import inclinePress from '../../src/strength/technique-sheets/incline-press.js';
import kickback from '../../src/strength/technique-sheets/kickback.js';
import lateralRaise from '../../src/strength/technique-sheets/lateral-raise.js';
import leanLateralRaise from '../../src/strength/technique-sheets/lean-lateral-raise.js';
import legCurl from '../../src/strength/technique-sheets/leg-curl.js';
import legExtension from '../../src/strength/technique-sheets/leg-extension.js';
import preacherCurl from '../../src/strength/technique-sheets/preacher-curl.js';
import pullUp from '../../src/strength/technique-sheets/pull-up.js';
import rdl from '../../src/strength/technique-sheets/rdl.js';
import rearDeltFly from '../../src/strength/technique-sheets/rear-delt-fly.js';
import reverseCrunch from '../../src/strength/technique-sheets/reverse-crunch.js';
import reverseLunge from '../../src/strength/technique-sheets/reverse-lunge.js';
import rfe1half from '../../src/strength/technique-sheets/rfe-1half.js';
import rfeSplitSquat from '../../src/strength/technique-sheets/rfe-split-squat.js';
import row from '../../src/strength/technique-sheets/row.js';
import skullCrusher from '../../src/strength/technique-sheets/skull-crusher.js';
import slRdl from '../../src/strength/technique-sheets/sl-rdl.js';
import splitSquat from '../../src/strength/technique-sheets/split-squat.js';
import triceps from '../../src/strength/technique-sheets/triceps.js';
import bandCurlAsk from '../../src/strength/technique-sheets/ask/band-curl.js';
import bandLateralRaiseAsk from '../../src/strength/technique-sheets/ask/band-lateral-raise.js';
import bandPullApartAsk from '../../src/strength/technique-sheets/ask/band-pull-apart.js';
import bandRowAsk from '../../src/strength/technique-sheets/ask/band-row.js';
import bodyweightSquatAsk from '../../src/strength/technique-sheets/ask/bodyweight-squat.js';
import calfRaiseAsk from '../../src/strength/technique-sheets/ask/calf-raise.js';
import calfRaiseBwAsk from '../../src/strength/technique-sheets/ask/calf-raise-bw.js';
import chinUpAsk from '../../src/strength/technique-sheets/ask/chin-up.js';
import closePressAsk from '../../src/strength/technique-sheets/ask/close-press.js';
import csRowAsk from '../../src/strength/technique-sheets/ask/cs-row.js';
import curlAsk from '../../src/strength/technique-sheets/ask/curl.js';
import dbBenchAsk from '../../src/strength/technique-sheets/ask/db-bench.js';
import dbHipThrustAsk from '../../src/strength/technique-sheets/ask/db-hip-thrust.js';
import dbSquatAsk from '../../src/strength/technique-sheets/ask/db-squat.js';
import deadBugAsk from '../../src/strength/technique-sheets/ask/dead-bug.js';
import ezCurlAsk from '../../src/strength/technique-sheets/ask/ez-curl.js';
import ezHipThrustAsk from '../../src/strength/technique-sheets/ask/ez-hip-thrust.js';
import ezRdlAsk from '../../src/strength/technique-sheets/ask/ez-rdl.js';
import ezReverseCurlAsk from '../../src/strength/technique-sheets/ask/ez-reverse-curl.js';
import ezRowAsk from '../../src/strength/technique-sheets/ask/ez-row.js';
import facePullAsk from '../../src/strength/technique-sheets/ask/face-pull.js';
import gluteBridgeAsk from '../../src/strength/technique-sheets/ask/glute-bridge.js';
import gobletSquatAsk from '../../src/strength/technique-sheets/ask/goblet-squat.js';
import hammerCurlAsk from '../../src/strength/technique-sheets/ask/hammer-curl.js';
import inclineCurlAsk from '../../src/strength/technique-sheets/ask/incline-curl.js';
import inclinePressAsk from '../../src/strength/technique-sheets/ask/incline-press.js';
import kickbackAsk from '../../src/strength/technique-sheets/ask/kickback.js';
import lateralRaiseAsk from '../../src/strength/technique-sheets/ask/lateral-raise.js';
import leanLateralRaiseAsk from '../../src/strength/technique-sheets/ask/lean-lateral-raise.js';
import legCurlAsk from '../../src/strength/technique-sheets/ask/leg-curl.js';
import legExtensionAsk from '../../src/strength/technique-sheets/ask/leg-extension.js';
import preacherCurlAsk from '../../src/strength/technique-sheets/ask/preacher-curl.js';
import pullUpAsk from '../../src/strength/technique-sheets/ask/pull-up.js';
import rdlAsk from '../../src/strength/technique-sheets/ask/rdl.js';
import rearDeltFlyAsk from '../../src/strength/technique-sheets/ask/rear-delt-fly.js';
import reverseCrunchAsk from '../../src/strength/technique-sheets/ask/reverse-crunch.js';
import reverseLungeAsk from '../../src/strength/technique-sheets/ask/reverse-lunge.js';
import rfe1halfAsk from '../../src/strength/technique-sheets/ask/rfe-1half.js';
import rfeSplitSquatAsk from '../../src/strength/technique-sheets/ask/rfe-split-squat.js';
import rowAsk from '../../src/strength/technique-sheets/ask/row.js';
import skullCrusherAsk from '../../src/strength/technique-sheets/ask/skull-crusher.js';
import slRdlAsk from '../../src/strength/technique-sheets/ask/sl-rdl.js';
import splitSquatAsk from '../../src/strength/technique-sheets/ask/split-squat.js';
import tricepsAsk from '../../src/strength/technique-sheets/ask/triceps.js';
import { BENCHES } from '../../src/strength/technique-sheets/benches.js';

const LIST = [
  bandCurl, bandLateralRaise, bandPullApart, bandRow, bodyweightSquat, calfRaise, calfRaiseBw, closePress, csRow, curl,
  dbBench, dbHipThrust, dbSquat, deadBug, ezCurl, ezHipThrust, ezRdl, ezReverseCurl, ezRow, facePull, gluteBridge, gobletSquat, chinUp, pullUp,
  hammerCurl, inclineCurl, inclinePress, kickback, lateralRaise, leanLateralRaise, legCurl, legExtension, preacherCurl,
  rdl, rearDeltFly, reverseCrunch, reverseLunge, rfe1half, rfeSplitSquat, row, skullCrusher, slRdl, splitSquat, triceps,
];
const ASK = { 'band-curl': bandCurlAsk, 'band-lateral-raise': bandLateralRaiseAsk, 'band-pull-apart': bandPullApartAsk, 'band-row': bandRowAsk, 'bodyweight-squat': bodyweightSquatAsk, 'calf-raise': calfRaiseAsk, 'calf-raise-bw': calfRaiseBwAsk, 'chin-up': chinUpAsk, 'close-press': closePressAsk, 'cs-row': csRowAsk, 'curl': curlAsk, 'db-bench': dbBenchAsk, 'db-hip-thrust': dbHipThrustAsk, 'db-squat': dbSquatAsk, 'dead-bug': deadBugAsk, 'ez-curl': ezCurlAsk, 'ez-hip-thrust': ezHipThrustAsk, 'ez-rdl': ezRdlAsk, 'ez-reverse-curl': ezReverseCurlAsk, 'ez-row': ezRowAsk, 'face-pull': facePullAsk, 'glute-bridge': gluteBridgeAsk, 'goblet-squat': gobletSquatAsk, 'hammer-curl': hammerCurlAsk, 'incline-curl': inclineCurlAsk, 'incline-press': inclinePressAsk, 'kickback': kickbackAsk, 'lateral-raise': lateralRaiseAsk, 'lean-lateral-raise': leanLateralRaiseAsk, 'leg-curl': legCurlAsk, 'leg-extension': legExtensionAsk, 'preacher-curl': preacherCurlAsk, 'pull-up': pullUpAsk, 'rdl': rdlAsk, 'rear-delt-fly': rearDeltFlyAsk, 'reverse-crunch': reverseCrunchAsk, 'reverse-lunge': reverseLungeAsk, 'rfe-1half': rfe1halfAsk, 'rfe-split-squat': rfeSplitSquatAsk, 'row': rowAsk, 'skull-crusher': skullCrusherAsk, 'sl-rdl': slRdlAsk, 'split-squat': splitSquatAsk, 'triceps': tricepsAsk };
const askOf = (id) => ASK[id];
/** A lift's answers with those of the lift it takes after (from). */
const asked = (id) => { const a = askOf(id); return a.from ? [...asked(a.from), ...a.ask] : a.ask; };
export const SHEETS = Object.fromEntries(LIST.map((s) => [s.id, { ...s, bench: BENCHES[s.id], map: askOf(s.id).map, own: askOf(s.id).ask, ask: asked(s.id) }]));
/** Lifts still waiting for a sheet. Only ever shorter: a new lift comes with its sheet. */
export const WAITING = [
  'ez-floor-press', 'ez-ohp', 'floor-press', 'ohp', 'push-up', 'seated-ohp',
];
