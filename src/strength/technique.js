/**
 * Lift technique pictures by lift id: keyed
 * by each move's id, with the lift's name from the program's library, so a
 * picture is always titled the way the workout list names the lift.
 */
import bandCurl from './moves/band-curl.js';
import bandLateralRaise from './moves/band-lateral-raise.js';
import bandPullApart from './moves/band-pull-apart.js';
import bandRow from './moves/band-row.js';
import bodyweightSquat from './moves/bodyweight-squat.js';
import calfRaiseBw from './moves/calf-raise-bw.js';
import calfRaise from './moves/calf-raise.js';
import chinUp from './moves/chin-up.js';
import closePress from './moves/close-press.js';
import csRow from './moves/cs-row.js';
import curl from './moves/curl.js';
import dbBench from './moves/db-bench.js';
import dbHipThrust from './moves/db-hip-thrust.js';
import dbSquat from './moves/db-squat.js';
import deadBug from './moves/dead-bug.js';
import ezCurl from './moves/ez-curl.js';
import ezFloorPress from './moves/ez-floor-press.js';
import ezOhp from './moves/ez-ohp.js';
import ezHipThrust from './moves/ez-hip-thrust.js';
import ezRdl from './moves/ez-rdl.js';
import ezReverseCurl from './moves/ez-reverse-curl.js';
import ezRow from './moves/ez-row.js';
import facePull from './moves/face-pull.js';
import floorPress from './moves/floor-press.js';
import gluteBridge from './moves/glute-bridge.js';
import hammerCurl from './moves/hammer-curl.js';
import inclineCurl from './moves/incline-curl.js';
import inclinePress from './moves/incline-press.js';
import kickback from './moves/kickback.js';
import lateralRaise from './moves/lateral-raise.js';
import leanLateralRaise from './moves/lean-lateral-raise.js';
import legCurl from './moves/leg-curl.js';
import legExtension from './moves/leg-extension.js';
import ohp from './moves/ohp.js';
import preacherCurl from './moves/preacher-curl.js';
import pullUp from './moves/pull-up.js';
import pushUp from './moves/push-up.js';
import rdl from './moves/rdl.js';
import rearDeltFly from './moves/rear-delt-fly.js';
import reverseCrunch from './moves/reverse-crunch.js';
import reverseLunge from './moves/reverse-lunge.js';
import rfe1half from './moves/rfe-1half.js';
import rfeSplitSquat from './moves/rfe-split-squat.js';
import row from './moves/row.js';
import seatedOhp from './moves/seated-ohp.js';
import skullCrusher from './moves/skull-crusher.js';
import slRdl from './moves/sl-rdl.js';
import splitSquat from './moves/split-squat.js';
import triceps from './moves/triceps.js';
import gobletSquat from './moves/goblet-squat.js';
import { EXERCISES } from './library.js';

/**
 * Every drawn move, by lift id. Add a lift: moves/<lift-id>.js (format: docs/strength-moves.md), its import and its name here; on a rebase conflict keep both.
 * Any of them can be asked for: by the lift the workout is on.
 */
export const MOVES = Object.fromEntries([
  bandCurl, bandLateralRaise, bandPullApart, bandRow, bodyweightSquat, calfRaiseBw, calfRaise, chinUp,
  closePress, csRow, curl, dbBench, dbHipThrust, dbSquat, deadBug, ezCurl,
  ezFloorPress, ezOhp, ezHipThrust, ezRdl, ezReverseCurl, ezRow, facePull, floorPress,
  gluteBridge, hammerCurl, inclineCurl, inclinePress, kickback, lateralRaise, leanLateralRaise, legCurl,
  legExtension, ohp, preacherCurl, pullUp, pushUp, rdl, rearDeltFly, reverseCrunch,
  reverseLunge, rfe1half, rfeSplitSquat, row, seatedOhp, skullCrusher, slRdl, splitSquat,
  triceps, gobletSquat,
].map((m) => [m.id, { ...m, name: EXERCISES[m.id]?.name ?? m.id }]));

/** The move for a lift id, or null when its pictures aren't drawn yet. */
export const moveFor = (id) => MOVES[id] ?? null;

/** One side at a time, one Done for both: "10 right arm, then 10 left arm, then Done." '' when the move file names no sides. @param {{ex: string, reps: number, side?: boolean}} step */
export function sidesLine(step) {
  const [a, b] = (step.side && moveFor(step.ex)?.sides) || [];
  return a ? `${step.reps} ${a}, then ${step.reps} ${b}, then Done.` : '';
}
