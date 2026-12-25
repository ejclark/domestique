/**
 * What a lift works, head by head (src/strength/muscle-parts/): complete, sourced, and in step with the technique sheets.
 * The rider's question: "which curl for which part of my arm, and is anything being missed?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, LIFTS, VERSUS, SOURCES, partsOf, tally } from '../../src/strength/muscle-parts/index.js';
import { PART_SOURCES } from '../../src/strength/muscle-parts/sources.js';
import { SHEETS } from '../../src/strength/technique-sheets/index.js';
import { EXERCISES } from '../../src/strength/library.js';
import { DAYS } from '../../src/strength/program.js';
import { bundle } from '../../tools/strength/muscles.mjs';

const RANK = { main: 3, helps: 2, braces: 1 };
const lines = Object.entries(LIFTS).flatMap(([id, l]) => Object.entries(l.parts).map(([part, x]) => ({ id, part, ...x, muscle: PARTS[part]?.muscle })));
const at = (id, muscle) => lines.filter((x) => x.id === id && x.muscle === muscle);

test('every lift in the app has its muscles mapped by part', () => {
  assert.deepEqual(Object.keys(EXERCISES).filter((id) => !LIFTS[id]), []);
});

test('a lift\'s parts add up to the muscles its technique sheet names, main for main', () => {
  for (const { id, map } of Object.values(SHEETS)) {
    const mains = [...new Set(lines.filter((x) => x.id === id && x.level === 'main').map((x) => x.muscle))].sort();
    if (map.helpers.some((m) => at(id, m).some((x) => x.level === 'main'))) assert.fail(`${id}: a helper of the sheet is main here`);
    assert.deepEqual(mains, [...map.main].sort(), `${id}: main muscles`);
    for (const m of map.helpers) assert.ok(at(id, m).some((x) => x.level === 'helps'), `${id}: ${m} should help`);
    for (const m of map.steady) assert.ok(at(id, m).length, `${id}: ${m} should brace`);
  }
});

test('more and less, never on and off: a lift\'s main muscle lists every one of its parts', () => {
  for (const id of Object.keys(LIFTS)) {
    for (const m of new Set(lines.filter((x) => x.id === id && x.level === 'main' && x.muscle !== 'back').map((x) => x.muscle))) {
      assert.deepEqual(partsOf(m).filter((p) => !LIFTS[id].parts[p]), [], `${id}: ${m}`);
    }
  }
});

test('each line has one source of the right kind, or says nobody knows', () => {
  for (const x of lines) {
    const where = `${x.id}: ${x.part}`;
    assert.ok(PARTS[x.part] && RANK[x.level], where);
    if (x.how === 'unknown') { assert.equal(x.src, null, where); assert.ok(x.effort == null && x.grew == null, where); continue; }
    const kind = SOURCES[x.src]?.kind;
    assert.ok(kind, `${where}: no source ${x.src}`);
    assert.equal(kind === 'anatomy', x.how === 'does', `${where}: ${x.how} from a source of kind ${kind}`);
    if (x.effort != null) assert.ok(kind === 'activity' && x.effort >= 0 && x.effort <= 1, `${where}: effort`);
    if (x.grew != null) assert.equal(kind, 'growth', `${where}: grew`);
  }
});

test('the short head, the deep ones and the like stay unknown until somebody measures them', () => {
  assert.ok(lines.filter((x) => x.part === 'biceps-short' && x.level === 'main').every((x) => x.how === 'unknown'), 'no curl study here told the inner head apart');
});

test('a comparison names lifts or holds, parts of its muscle, and a study', () => {
  for (const v of VERSUS) {
    assert.ok(['a', 'b', 'same'].includes(v.more) && v.says && SOURCES[v.src] && SOURCES[v.src].kind !== 'anatomy', v.says);
    for (const p of v.parts) assert.equal(PARTS[p]?.muscle, v.muscle, v.says);
    assert.ok(LIFTS[v.a] || LIFTS[v.b] || /,/.test(v.a), v.says);
  }
});

test('its words are short, plain, and none of its own sources goes unused', () => {
  const texts = [...Object.values(LIFTS).flatMap((l) => [l.note, ...Object.values(l.whole ?? {}).map((w) => w.says)]).filter(Boolean), ...VERSUS.map((v) => v.says)];
  for (const t of texts) { assert.ok(t.split(' ').length <= 36, t); assert.doesNotMatch(t, /[—–]|\bactivat|\bisolat/i, t); }
  const used = bundle().sources;
  assert.deepEqual(Object.keys(PART_SOURCES).filter((id) => !used[id]), []);
});

test('the four-day week trains every part it means to grow', () => {
  const week = tally(['u4a', 'l4a', 'u4b', 'l4b'].flatMap((d) => DAYS[d].items));
  assert.deepEqual(Object.keys(week).filter((p) => !week[p].lifts.length && !['erectors', 'abs-deep', 'grip', 'cuff-back'].includes(p)), []);
});
