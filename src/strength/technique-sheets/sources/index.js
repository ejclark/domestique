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
import bodyweightSquat from './bodyweight-squat.js';
import curl from './curl.js';
import dbBench from './db-bench.js';
import dbHipThrust from './db-hip-thrust.js';
import ezHipThrust from './ez-hip-thrust.js';
import ezRdl from './ez-rdl.js';
import gluteBridge from './glute-bridge.js';
import gobletSquat from './goblet-squat.js';
import inclinePress from './incline-press.js';
import rdl from './rdl.js';
import reverseLunge from './reverse-lunge.js';
import rfe1half from './rfe-1half.js';
import rfeSplitSquat from './rfe-split-squat.js';
import row from './row.js';
import slRdl from './sl-rdl.js';
import splitSquat from './split-squat.js';

/** What kind each of the teaching's sources is, for those a sheet uses. */
const KINDS = {
  activity: [
    'bridge-review', 'handgrip-study',
  ],
  coaching: [
    'ace-bulgarian', 'ace-chest-press', 'ace-glute-bridge', 'ace-goblet', 'ace-hammer-curl', 'ace-incline-press',
    'ace-rdl', 'ace-reverse-lunge', 'ace-seated-curl', 'ace-single-leg-rdl', 'ace-squat', 'ace-staggered',
    'floor-press-clinic', 'hk-db-bench', 'hk-goblet', 'hk-hip-thrust', 'hk-reverse-lunge', 'hk-rfe', 'hk-split-squat',
    'mayo-band-curl', 'nasm-bar-rdl', 'nasm-bench-elbow', 'nasm-bulgarian', 'nasm-db-rdl', 'nasm-floor-bridge',
    'nasm-goblet', 'nasm-incline', 'nsca-lifting', 'nsca-lifts', 'nsca-lunge', 'ptq-rows', 'scj-hip-thrust',
    'squat-assessment',
  ],
  growth: [
    'curl-angle-study', 'low-load-failure',
  ],
  injury: [
    'biceps-tear-video',
  ],
  load: [
    'step-length',
  ],
  motion: [
    'lunge-width',
  ],
};
const kindOf = Object.fromEntries(Object.entries(KINDS).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));

export const LISTS = [
  bodyweightSquat, curl, dbBench, dbHipThrust, ezHipThrust, ezRdl, gluteBridge, gobletSquat, inclinePress, rdl,
  reverseLunge, rfe1half, rfeSplitSquat, row, slRdl, splitSquat,
];
export const SOURCES = {
  ...Object.fromEntries(Object.entries(TEACHING).map(([id, s]) => [id, { kind: kindOf[id], ...s }])),
  ...Object.assign({}, ...LISTS),
};
