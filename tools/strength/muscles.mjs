/**
 * What the lifts work, by head or part of the muscle (src/strength/muscle-parts/).
 *   node tools/strength/muscles.mjs [lift ...]   a lift's parts, main first
 *   node tools/strength/muscles.mjs --week       sets a part gets in the four-day week, and the parts that get none
 *   node tools/strength/muscles.mjs --json       everything, sources and rules included, for the drawing and 3D jobs
 */
import { PARTS, LIFTS, VERSUS, SOURCES, RULES, shades, tally } from '../../src/strength/muscle-parts/index.js';
import { DAYS } from '../../src/strength/program.js';

const WEEK = ['u4a', 'l4a', 'u4b', 'l4b'];
const week = () => tally(WEEK.flatMap((d) => DAYS[d].items));
const RANK = ['main', 'helps', 'braces'];

/** All of it as one object; only the sources it names. */
export function bundle() {
  const lifts = Object.fromEntries(Object.entries(LIFTS).map(([id, l]) => [id, { ...l, shades: shades(id) }]));
  const used = new Set([...Object.values(LIFTS).flatMap((l) => [...Object.values(l.parts), ...Object.values(l.whole ?? {})].map((x) => x.src)), ...VERSUS.map((v) => v.src), ...Object.values(PARTS).map((p) => p.does)].filter(Boolean));
  return { made: 'node tools/strength/muscles.mjs --json', rules: RULES, parts: PARTS, lifts, versus: VERSUS, week: week(), sources: Object.fromEntries([...used].sort().map((id) => [id, SOURCES[id]])) };
}

function main(args) {
  if (args.includes('--json')) { console.log(JSON.stringify(bundle(), null, 1)); return; }
  if (args.includes('--week')) {
    for (const [p, s] of Object.entries(week())) console.log(`${PARTS[p].muscle.padEnd(11)} ${PARTS[p].name.padEnd(32)} main ${String(s.main).padStart(2)}  helps ${String(s.helps).padStart(2)}  ${s.lifts.join(', ') || 'NOTHING'}`);
    return;
  }
  for (const id of args.length ? args : Object.keys(LIFTS)) {
    console.log(`\n${id}: ${LIFTS[id].note ?? ''}`);
    for (const [p, l] of Object.entries(LIFTS[id].parts).sort((a, b) => RANK.indexOf(a[1].level) - RANK.indexOf(b[1].level))) {
      console.log(`  ${l.level.padEnd(7)} ${PARTS[p].name.padEnd(32)} ${l.how.padEnd(8)} ${l.effort != null ? `effort ${l.effort}` : l.grew != null ? `grew ${l.grew}%` : ''}  ${l.src ?? ''}`);
    }
  }
}
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main(process.argv.slice(2));
