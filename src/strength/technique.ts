/**
 * Lift technique pictures by lift id: keyed
 * by each move's id, with the lift's name from the program's library, so a
 * picture is always titled the way the workout list names the lift.
 */
import bandCurl from './moves/band-curl.ts';
import bandLateralRaise from './moves/band-lateral-raise.ts';
import bandPullApart from './moves/band-pull-apart.ts';
import bandRow from './moves/band-row.ts';
import bodyweightSquat from './moves/bodyweight-squat.ts';
import calfRaiseBw from './moves/calf-raise-bw.ts';
import calfRaise from './moves/calf-raise.ts';
import chinUp from './moves/chin-up.ts';
import closePress from './moves/close-press.ts';
import csRow from './moves/cs-row.ts';
import curl from './moves/curl.ts';
import dbBench from './moves/db-bench.ts';
import dbHipThrust from './moves/db-hip-thrust.ts';
import dbSquat from './moves/db-squat.ts';
import deadBug from './moves/dead-bug.ts';
import ezCurl from './moves/ez-curl.ts';
import ezFloorPress from './moves/ez-floor-press.ts';
import ezOhp from './moves/ez-ohp.ts';
import ezHipThrust from './moves/ez-hip-thrust.ts';
import ezRdl from './moves/ez-rdl.ts';
import ezReverseCurl from './moves/ez-reverse-curl.ts';
import ezRow from './moves/ez-row.ts';
import facePull from './moves/face-pull.ts';
import floorPress from './moves/floor-press.ts';
import gluteBridge from './moves/glute-bridge.ts';
import hammerCurl from './moves/hammer-curl.ts';
import inclineCurl from './moves/incline-curl.ts';
import inclinePress from './moves/incline-press.ts';
import kickback from './moves/kickback.ts';
import lateralRaise from './moves/lateral-raise.ts';
import leanLateralRaise from './moves/lean-lateral-raise.ts';
import legCurl from './moves/leg-curl.ts';
import legExtension from './moves/leg-extension.ts';
import ohp from './moves/ohp.ts';
import preacherCurl from './moves/preacher-curl.ts';
import pullUp from './moves/pull-up.ts';
import pushUp from './moves/push-up.ts';
import rdl from './moves/rdl.ts';
import rearDeltFly from './moves/rear-delt-fly.ts';
import reverseCrunch from './moves/reverse-crunch.ts';
import reverseLunge from './moves/reverse-lunge.ts';
import rfe1half from './moves/rfe-1half.ts';
import rfeSplitSquat from './moves/rfe-split-squat.ts';
import row from './moves/row.ts';
import seatedOhp from './moves/seated-ohp.ts';
import skullCrusher from './moves/skull-crusher.ts';
import slRdl from './moves/sl-rdl.ts';
import splitSquat from './moves/split-squat.ts';
import triceps from './moves/triceps.ts';
import gobletSquat from './moves/goblet-squat.ts';
import { EXERCISES } from './library.ts';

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
].map((m) => [m.id, { ...m, name: EXERCISES[m.id]?.name ?? m.id }] as const));

/** The move for a lift id, or null when its pictures aren't drawn yet. */
export const moveFor = (id) => MOVES[id] ?? null;

/** One side at a time, one Done for both: "10 right arm, then 10 left arm, then Done." '' when the move file names no sides. */
export function sidesLine(step: {ex: string, reps?: number, side?: boolean}) {
  const [a, b] = (step.side && moveFor(step.ex)?.sides) || [];
  return a ? `${step.reps} ${a}, then ${step.reps} ${b}, then Done.` : '';
}
