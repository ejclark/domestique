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
import squat from './bodyweight-squat.js';
import curl from './curl.js';
import bench from './db-bench.js';
import incline from './incline-press.js';
import row from './row.js';

/** What kind each of the teaching's sources is, for those a sheet uses. */
const KINDS = {
  activity: ['handgrip-study'],
  coaching: ['ace-chest-press', 'ace-hammer-curl', 'ace-incline-press', 'ace-seated-curl', 'ace-squat', 'floor-press-clinic', 'hk-db-bench', 'mayo-band-curl', 'nasm-bench-elbow', 'nasm-goblet', 'nasm-incline', 'nsca-lifting', 'nsca-lifts', 'ptq-rows', 'squat-assessment'],
  growth: ['curl-angle-study'],
  injury: ['biceps-tear-video'],
};
const kindOf = Object.fromEntries(Object.entries(KINDS).flatMap(([kind, ids]) => ids.map((id) => [id, kind])));

export const LISTS = [squat, curl, bench, incline, row];
export const SOURCES = {
  ...Object.fromEntries(Object.entries(TEACHING).map(([id, s]) => [id, { kind: kindOf[id], ...s }])),
  ...Object.assign({}, ...LISTS),
};
