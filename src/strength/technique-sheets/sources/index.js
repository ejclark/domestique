/**
 * Every source a technique sheet or an answer may name: the teaching's own (../../teaching/) and, a file for each lift that
 * first needed them, more: id -> { who, kind, url, says }. says is our own summary, in the scope the page gives it.
 *
 * kind is the most a source can show:
 *   growth    muscle size, measured over weeks of training
 *   strength  strength, measured over weeks of training
 *   injury    who got hurt, or pain
 *   load      force on a joint or tendon, measured or modelled
 *   activity  the electrical signal in a muscle during a rep (EMG): how hard it works, not whether it grows
 *   motion    how bodies move, measured
 *   coaching  what a professional body, a clinic or a coaching text teaches
 */
import { SOURCES as TEACHING } from '../../teaching/index.js';
import bandCurl from './band-curl.js';
import bandLateralRaise from './band-lateral-raise.js';
import bandPullApart from './band-pull-apart.js';
import bandRow from './band-row.js';
import bodyweightSquat from './bodyweight-squat.js';
import calfRaise from './calf-raise.js';
import calfRaiseBw from './calf-raise-bw.js';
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

/** What kind each of the teaching's sources is, for those a sheet uses. */
const KINDS = {
  activity: [
    'vasconcelos-row-angle', 'bridge-review', 'ez-curl-study', 'handgrip-study', 'reverse-fly-study', 'rows-and-pull-ups',
  ],
  coaching: [
    'achilles-insertion', 'plate-edge-maker', 'oxford-tennis-elbow', 'ace-band-use', 'ace-bent-row', 'ace-bulgarian', 'ace-calf-wall', 'ace-chest-press', 'ace-chin-ups', 'ace-dead-bug',
    'ace-glute-bridge', 'ace-goblet', 'ace-hammer-curl', 'ace-heel-raise', 'ace-incline-fly', 'ace-incline-press',
    'ace-kickback', 'ace-lateral-raise', 'ace-leg-curl', 'ace-lying-triceps', 'ace-machine-row', 'ace-overhead-triceps',
    'ace-pad-curl', 'ace-pull-up', 'ace-raise-pinch', 'ace-rdl', 'ace-reverse-crunch', 'ace-reverse-lunge', 'ace-seated-curl',
    'ace-single-leg-rdl', 'ace-squat', 'ace-staggered', 'arm-load-study', 'bar-maker', 'floor-press-clinic', 'hk-band-raise',
    'hk-db-bench', 'hk-face-pull', 'hk-goblet', 'hk-hip-thrust', 'hk-reverse-lunge', 'hk-rfe', 'hk-split-squat',
    'hk-triceps', 'leg-extension-course', 'lifetime-row', 'mayo-band-curl', 'mayo-band-row', 'nasm-bar-rdl',
    'nasm-bench-elbow', 'nasm-bulgarian', 'nasm-close-grip', 'nasm-db-rdl', 'nasm-dead-bug', 'nasm-face-pull',
    'nasm-floor-bridge', 'nasm-goblet', 'nasm-incline', 'nasm-leg-curl', 'nsca-calf', 'nsca-face-pull', 'nsca-lifting',
    'nsca-lifts', 'nsca-lunge', 'ptq-rows', 'pull-up-trial', 'scj-hip-thrust', 'scj-shoulder-mods', 'squat-assessment',
  ],
  growth: [
    'leg-extension-range', 'curl-angle-study', 'low-load-failure',
  ],
  injury: [
    'band-eye-injuries', 'biceps-tear-video',
  ],
  load: [
    'escamilla-review', 'rowing-spine-load', 'step-length',
  ],
  motion: [
    'lunge-width', 'pull-up-grip',
  ],
};
const kindOf = Object.fromEntries(Object.entries(KINDS).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));

export const LISTS = [
  bandCurl, bandLateralRaise, bandPullApart, bandRow, bodyweightSquat, calfRaise, calfRaiseBw, closePress, csRow, curl,
  dbBench, dbHipThrust, dbSquat, deadBug, ezCurl, ezHipThrust, ezRdl, ezReverseCurl, ezRow, facePull, gluteBridge, gobletSquat,
  hammerCurl, inclineCurl, inclinePress, kickback, lateralRaise, leanLateralRaise, legCurl, legExtension, preacherCurl,
  rdl, rearDeltFly, reverseCrunch, reverseLunge, rfe1half, rfeSplitSquat, row, skullCrusher, slRdl, splitSquat, triceps,
];
export const SOURCES = {
  ...Object.fromEntries(Object.entries(TEACHING).map(([id, s]) => [id, { kind: kindOf[id], ...s }])),
  ...Object.assign({}, ...LISTS),
};
