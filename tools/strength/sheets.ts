/**
 * All technique sheets at once, for our tools and tests; the app opens the one it needs (src/strength/ask-lift.ts).
 * Technique sheets: what each lift has to look like, as numbers a test can hold the drawing to. Data only.
 * test/strength/technique-truth.test.ts measures every drawing against its sheet on every push (ADR 0087); a lift with
 * no sheet fails too. General technique, not medical advice.
 *
 * One sheet:
 *   job      what the lift is for, in a line
 *   phases   in, start, lowering, bottom, up, end, out, in words (a lift that starts low: in, start, up, top, lowering, end, out)
 *   hold     how the hands hold the weight, as grips.ts names it
 *   checks   what must be true, each { at, measure, min?, max?, aim?, side?, guards, part, fault, why, backing, src }
 *     at       a moment of the rep, 0 (Start) to 1 (the far end), a stretch of it [from, to], or a card's id ('setup-2')
 *     measure  a reading of test/strength/technique-measure.ts; min and max are what we accept, aim is what to draw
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
 * And from benches.ts: bench, how its back pad and seat are set.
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
import bandCurl from '../../src/strength/technique-sheets/band-curl.ts';
import bandLateralRaise from '../../src/strength/technique-sheets/band-lateral-raise.ts';
import bandPullApart from '../../src/strength/technique-sheets/band-pull-apart.ts';
import bandRow from '../../src/strength/technique-sheets/band-row.ts';
import bodyweightSquat from '../../src/strength/technique-sheets/bodyweight-squat.ts';
import calfRaise from '../../src/strength/technique-sheets/calf-raise.ts';
import calfRaiseBw from '../../src/strength/technique-sheets/calf-raise-bw.ts';
import chinUp from '../../src/strength/technique-sheets/chin-up.ts';
import closePress from '../../src/strength/technique-sheets/close-press.ts';
import csRow from '../../src/strength/technique-sheets/cs-row.ts';
import curl from '../../src/strength/technique-sheets/curl.ts';
import dbBench from '../../src/strength/technique-sheets/db-bench.ts';
import dbHipThrust from '../../src/strength/technique-sheets/db-hip-thrust.ts';
import dbSquat from '../../src/strength/technique-sheets/db-squat.ts';
import deadBug from '../../src/strength/technique-sheets/dead-bug.ts';
import ezCurl from '../../src/strength/technique-sheets/ez-curl.ts';
import ezHipThrust from '../../src/strength/technique-sheets/ez-hip-thrust.ts';
import ezRdl from '../../src/strength/technique-sheets/ez-rdl.ts';
import ezReverseCurl from '../../src/strength/technique-sheets/ez-reverse-curl.ts';
import ezRow from '../../src/strength/technique-sheets/ez-row.ts';
import facePull from '../../src/strength/technique-sheets/face-pull.ts';
import gluteBridge from '../../src/strength/technique-sheets/glute-bridge.ts';
import gobletSquat from '../../src/strength/technique-sheets/goblet-squat.ts';
import hammerCurl from '../../src/strength/technique-sheets/hammer-curl.ts';
import inclineCurl from '../../src/strength/technique-sheets/incline-curl.ts';
import inclinePress from '../../src/strength/technique-sheets/incline-press.ts';
import kickback from '../../src/strength/technique-sheets/kickback.ts';
import lateralRaise from '../../src/strength/technique-sheets/lateral-raise.ts';
import leanLateralRaise from '../../src/strength/technique-sheets/lean-lateral-raise.ts';
import legCurl from '../../src/strength/technique-sheets/leg-curl.ts';
import legExtension from '../../src/strength/technique-sheets/leg-extension.ts';
import preacherCurl from '../../src/strength/technique-sheets/preacher-curl.ts';
import pullUp from '../../src/strength/technique-sheets/pull-up.ts';
import rdl from '../../src/strength/technique-sheets/rdl.ts';
import rearDeltFly from '../../src/strength/technique-sheets/rear-delt-fly.ts';
import reverseCrunch from '../../src/strength/technique-sheets/reverse-crunch.ts';
import reverseLunge from '../../src/strength/technique-sheets/reverse-lunge.ts';
import rfe1half from '../../src/strength/technique-sheets/rfe-1half.ts';
import rfeSplitSquat from '../../src/strength/technique-sheets/rfe-split-squat.ts';
import row from '../../src/strength/technique-sheets/row.ts';
import skullCrusher from '../../src/strength/technique-sheets/skull-crusher.ts';
import slRdl from '../../src/strength/technique-sheets/sl-rdl.ts';
import splitSquat from '../../src/strength/technique-sheets/split-squat.ts';
import triceps from '../../src/strength/technique-sheets/triceps.ts';
import bandCurlAsk from '../../src/strength/technique-sheets/ask/band-curl.ts';
import bandLateralRaiseAsk from '../../src/strength/technique-sheets/ask/band-lateral-raise.ts';
import bandPullApartAsk from '../../src/strength/technique-sheets/ask/band-pull-apart.ts';
import bandRowAsk from '../../src/strength/technique-sheets/ask/band-row.ts';
import bodyweightSquatAsk from '../../src/strength/technique-sheets/ask/bodyweight-squat.ts';
import calfRaiseAsk from '../../src/strength/technique-sheets/ask/calf-raise.ts';
import calfRaiseBwAsk from '../../src/strength/technique-sheets/ask/calf-raise-bw.ts';
import chinUpAsk from '../../src/strength/technique-sheets/ask/chin-up.ts';
import closePressAsk from '../../src/strength/technique-sheets/ask/close-press.ts';
import csRowAsk from '../../src/strength/technique-sheets/ask/cs-row.ts';
import curlAsk from '../../src/strength/technique-sheets/ask/curl.ts';
import dbBenchAsk from '../../src/strength/technique-sheets/ask/db-bench.ts';
import dbHipThrustAsk from '../../src/strength/technique-sheets/ask/db-hip-thrust.ts';
import dbSquatAsk from '../../src/strength/technique-sheets/ask/db-squat.ts';
import deadBugAsk from '../../src/strength/technique-sheets/ask/dead-bug.ts';
import ezCurlAsk from '../../src/strength/technique-sheets/ask/ez-curl.ts';
import ezHipThrustAsk from '../../src/strength/technique-sheets/ask/ez-hip-thrust.ts';
import ezRdlAsk from '../../src/strength/technique-sheets/ask/ez-rdl.ts';
import ezReverseCurlAsk from '../../src/strength/technique-sheets/ask/ez-reverse-curl.ts';
import ezRowAsk from '../../src/strength/technique-sheets/ask/ez-row.ts';
import facePullAsk from '../../src/strength/technique-sheets/ask/face-pull.ts';
import gluteBridgeAsk from '../../src/strength/technique-sheets/ask/glute-bridge.ts';
import gobletSquatAsk from '../../src/strength/technique-sheets/ask/goblet-squat.ts';
import hammerCurlAsk from '../../src/strength/technique-sheets/ask/hammer-curl.ts';
import inclineCurlAsk from '../../src/strength/technique-sheets/ask/incline-curl.ts';
import inclinePressAsk from '../../src/strength/technique-sheets/ask/incline-press.ts';
import kickbackAsk from '../../src/strength/technique-sheets/ask/kickback.ts';
import lateralRaiseAsk from '../../src/strength/technique-sheets/ask/lateral-raise.ts';
import leanLateralRaiseAsk from '../../src/strength/technique-sheets/ask/lean-lateral-raise.ts';
import legCurlAsk from '../../src/strength/technique-sheets/ask/leg-curl.ts';
import legExtensionAsk from '../../src/strength/technique-sheets/ask/leg-extension.ts';
import preacherCurlAsk from '../../src/strength/technique-sheets/ask/preacher-curl.ts';
import pullUpAsk from '../../src/strength/technique-sheets/ask/pull-up.ts';
import rdlAsk from '../../src/strength/technique-sheets/ask/rdl.ts';
import rearDeltFlyAsk from '../../src/strength/technique-sheets/ask/rear-delt-fly.ts';
import reverseCrunchAsk from '../../src/strength/technique-sheets/ask/reverse-crunch.ts';
import reverseLungeAsk from '../../src/strength/technique-sheets/ask/reverse-lunge.ts';
import rfe1halfAsk from '../../src/strength/technique-sheets/ask/rfe-1half.ts';
import rfeSplitSquatAsk from '../../src/strength/technique-sheets/ask/rfe-split-squat.ts';
import rowAsk from '../../src/strength/technique-sheets/ask/row.ts';
import skullCrusherAsk from '../../src/strength/technique-sheets/ask/skull-crusher.ts';
import slRdlAsk from '../../src/strength/technique-sheets/ask/sl-rdl.ts';
import splitSquatAsk from '../../src/strength/technique-sheets/ask/split-squat.ts';
import tricepsAsk from '../../src/strength/technique-sheets/ask/triceps.ts';
import { BENCHES } from '../../src/strength/technique-sheets/benches.ts';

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
/** One check and one sheet, as much of them as our tools read; what each part means stands on top. */
export type Check = { at: number | number[] | string, measure: string, min?: number, max?: number, aim?: number, side?: string, guards?: string, part?: string, fault: string, why?: string, backing: string, src: string[] };
type View = { view: string, shows?: string, why?: string };
export type Sheet = { checks: Check[], dont?: { measure: string, min?: number, max?: number, side?: string }, views?: { main: View, second?: View } };
export const SHEETS = Object.fromEntries(LIST.map((s) => [s.id, { ...s, bench: BENCHES[s.id], map: askOf(s.id).map, own: askOf(s.id).ask, ask: asked(s.id) }]));
/** Lifts still waiting for a sheet. Only ever shorter: a new lift comes with its sheet. */
export const WAITING = [
  'ez-floor-press', 'ez-ohp', 'floor-press', 'ohp', 'push-up', 'seated-ohp',
];
