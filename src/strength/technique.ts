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
import type { Joints } from './card.ts';
import type { Mark, Pose } from './figure.ts';

/** What is drawn besides the body: a bench, an arrow, a line to the floor. card: which picture it is for. */
type Draws = (j?: Joints, card?: string) => Mark[];
/** What each hand holds. */
type Held = (j?: Joints, card?: string, how?: { loop?: boolean }) => { near?: Mark[], far?: Mark[], over?: Mark[] };
/** One picture of a lift: how the body stands in it, and what else is drawn. */
export type Card = { pose?: Pose, extra?: Draws, behind?: Draws, hold?: Held, kit?: Draws, view?: string, title?: string, verb?: string, inset?: unknown, ghost?: string, depthAt?: { x0: number, x1: number, y: number } };
/** One step of the way in. */
export type Frame = Card & { pose: Pose, say: string, still?: boolean };
/** One side of a lift that is posed at all. */
export type Posed = Card & { pose: Pose };
/** What a move file says of its lift (docs/strength-moves.md), with the name the workout gives it. */
export type Move = {
  id: string, name: string, short: string, starts?: string, muscles: string[], paint?: string[], tempo: { down: number, up: number }, depth: string, up: string, grip?: string, bench?: string, way?: string,
  mistake: { fault: string, fix: string, parts: string[] }, supports: { x0: number, x1: number, y: number, hang?: boolean }[], sources: string[], kit: Draws, hold: Held,
  cards: { setup: Card & { loop?: boolean, frames?: Frame[] }, start: Posed, mistake: Posed, top?: Posed, down?: Posed, bottom?: Posed, up?: Posed, finish?: Posed },
  wayKeys?: string[], scale?: number, gentle?: boolean, hangs?: boolean, bail?: string, ahead?: number, sides?: string[],
  angled?: { open: number, dip: number, turn: number, top?: number[], room?: number[], pad: { x0: number, x1: number, y: number, incline?: number, hinge?: number, seat?: number }, stand?: { lift: number, aim: number[], mid: number[] } },
};

/**
 * Every drawn move, by lift id. Add a lift: moves/<lift-id>.js (format: docs/strength-moves.md), its import and its name here; on a rebase conflict keep both.
 * Any of them can be asked for: by the lift the workout is on.
 */
export const MOVES: Record<string, Move> = Object.fromEntries([
  bandCurl, bandLateralRaise, bandPullApart, bandRow, bodyweightSquat, calfRaiseBw, calfRaise, chinUp,
  closePress, csRow, curl, dbBench, dbHipThrust, dbSquat, deadBug, ezCurl,
  ezFloorPress, ezOhp, ezHipThrust, ezRdl, ezReverseCurl, ezRow, facePull, floorPress,
  gluteBridge, hammerCurl, inclineCurl, inclinePress, kickback, lateralRaise, leanLateralRaise, legCurl,
  legExtension, ohp, preacherCurl, pullUp, pushUp, rdl, rearDeltFly, reverseCrunch,
  reverseLunge, rfe1half, rfeSplitSquat, row, seatedOhp, skullCrusher, slRdl, splitSquat,
  triceps, gobletSquat,
].map((m) => [m.id, { ...m, name: EXERCISES[m.id]?.name ?? m.id }] as const));

/** The move for a lift id, or null when its pictures aren't drawn yet. */
export const moveFor = (id: string): Move|null => MOVES[id] ?? null;

/** One side at a time, one Done for both: "10 right arm, then 10 left arm, then Done." '' when the move file names no sides. */
export function sidesLine(step: {ex: string, reps?: number, side?: boolean}) {
  const [a, b] = (step.side && moveFor(step.ex)?.sides) || [];
  return a ? `${step.reps} ${a}, then ${step.reps} ${b}, then Done.` : '';
}
