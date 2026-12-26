/**
 * What went missing when the lifting screens were joined (Dec 25) and nobody said so: brought back, and held here so that the next join can't drop it
 * without a red test. The three short steps before a lift went twice in one day; a comment beside them did not save them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXERCISES } from '../../src/strength/library.js';
import { stepsOf, threeOf } from '../../src/strength/teach.js';
import { teachingFor } from '../../src/strength/teaching/index.js';
import { restFoot } from '../../src/strength/live-ui.js';
import { techView } from '../../src/strength/render.js';
import { weekScreen } from '../../src/strength/week-view.js';
import { DAYS, SPLITS } from '../../src/strength/program.js';
import { TOURS } from '../../src/lifter3d/tour.js';

const css = (f) => readFileSync(new URL(`../../${f}.css`, import.meta.url), 'utf8');

test('Q: "What are the three things to do on this lift?" Three short steps, all up at once, on every lift, with the camera\'s own among them', () => {
  for (const ex of Object.keys(EXERCISES)) {
    const shown = TOURS[ex]?.stops.map((s) => s.step) ?? null;
    const three = threeOf(ex, shown);
    assert.equal(new Set(three).size, 3, `${ex}: ${three.join(' / ')}`);
    if (shown) assert.deepEqual(shown.filter((s) => !three.includes(s)), [], `${ex}: a step the camera shows is on the list, so it can light up`);
    else assert.deepEqual(three, stepsOf(ex));
  }
  assert.deepEqual(threeOf('triceps', TOURS.triceps.stops.map((s) => s.step)).at(-1), 'Weight stays off your head', 'the safety step is never the one left out');
  assert.deepEqual(threeOf('db-bench', TOURS['db-bench'].stops.map((s) => s.step)), ['Shoulder blades back and down', 'Elbows halfway out', 'Finish over your shoulders'], 'in the order they are done');
});

test('Q: "Do they stay there?" From the lesson to the last ten seconds of the rest; a question about the last set borrows the place, and gives it back', () => {
  const rest = (o) => restFoot({ ms: 30000, voice: true, setup: ['Palms face your feet.'], list: true, ...o });
  assert.equal(rest({}).list, true);
  assert.equal(rest({ step: 'Elbows halfway out' }).list, true, 'the one the figure shows is lit on the list, not said beside it');
  assert.equal(rest({ ms: 3000, question: 'How many were left?' }).list, undefined);
  assert.equal(rest({ ms: 13000, question: 'How many were left?' }).list, true);
  assert.equal(restFoot({ ms: 30000, setup: ['Palms face your feet.'] }).say, 'Palms face your feet.', 'no list: the line says how to hold it, as before');
  const all = css('strength');
  assert.match(all, /\.st-steps-3\[data-list="true"\] li \{[^}]*opacity: 1; visibility: visible/, 'none of the three is hidden');
  assert.match(all, /\.st-steps-3:not\(\[data-list="true"\]\)/, 'and the list is not put away off the screen');
});

test('Q: "Where do I look?" The steps stand left of the lifter, and the eye goes on from the words to him; he keeps his place all rest long', () => {
  const wide = css('strength-wide');
  assert.match(wide, /\[data-beside="true"\]:not\(\[hidden\]\) \{[^}]*grid-template-areas: "bar bar bar bar" "label steps stage next"/, 'words, then the picture they speak of, then the weight');
  const main = readFileSync(new URL('../../src/strength/main.js', import.meta.url), 'utf8');
  assert.match(main, /const beside = v\.phase === 'rest' && Boolean\(before \|\| film\?\.steps\?\.length\)/, 'from the first second, not when the words come');
  assert.match(css('strength'), /\[data-list="true"\]\[data-wait="true"\] \{ display: none; \}/, 'upright they give the one line up to a question');
});
test('Q: "And with my phone on its side?" 328 px high, there is no room for the list: the foot line says the step, or how to hold it, one at a time as before', () => {
  const rest = (o) => restFoot({ ms: 30000, setup: ['Palms face your feet.'], list: true, ...o });
  assert.deepEqual([rest({}).aside, rest({ step: 'Elbows halfway out' }).aside], ['Palms face your feet.', 'Elbows halfway out']);
  assert.equal(rest({ step: 'Elbows halfway out' }).say, '', 'it holds nothing else back');
  assert.match(css('strength'), /#live \.st-foot\[data-aside="true"\] \{ display: none; \}/, 'stronger than the phone\'s own rule for that line, or both stand on one place');
  assert.match(readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), /id="rest"[\s\S]*id="foot"/, 'the line stands inside the rest, not right under #live');
  const low = css('strength-wide').split('(max-height: 420px) and (pointer: coarse)')[1];
  assert.match(low, /\.st-steps-3\[data-list="true"\], [^{]*\.st-hold \{ display: none; \}/);
  assert.match(low, /\.st-foot\[data-aside="true"\]:not\(\[hidden\]\) \{ display: block; \}/);
});
test('Q: "Where is the floor?" Under the 3D lifter too: one line, with the words below it', () => {
  assert.match(css('strength-set'), /\.st-stage:has\(> \.st-demo-fig > \.st-3d\)::after \{[^}]*bottom: 0;[^}]*height: 2px;[^}]*var\(--breath, 1\)/);
});

test('Q: "Where do my hard rides go?" The week screen says so, with a calendar and without one', () => {
  const o = { sessions: [], now: Date.UTC(2026, 11, 26), planned: null, swapIn: 3, extras: [], workoutOf: (id) => DAYS[id], minutesOf: () => 30 };
  const week = SPLITS[4].days.map((id, k) => ({ id, name: DAYS[id].name, today: k === 0, done: false }));
  assert.match(weekScreen({ ...o, week, cells: [] }).rule, /Hard rides on the days between\.$/);
});

/** Said on the drawings until Dec 25 and nowhere else; read one by one, and the ones about safety or form put back in words. */
const NOTES = {
  triceps: /behind your head, clear of your neck/,
  rdl: /back stays flat, film one set from the side, phone at hip height/, 'ez-rdl': /back stays flat, film one set from the side, phone at hip height/, 'sl-rdl': /back stays flat, film one set from the side, phone at hip height/,
  'db-bench': /Head and hips stay on the bench/, 'floor-press': /feet flat/, 'ez-floor-press': /feet flat/, 'close-press': /feet flat/,
  'db-hip-thrust': /Chin tucked, eyes forward/, 'ez-hip-thrust': /Shins upright, chin tucked, eyes forward/,
  'goblet-squat': /Big breath, brace/, 'split-squat': /Front knee can go forward, heel down[^]*knees bent, back flat: dumbbells down/,
  'ez-row': /bar close/, row: /shoulder away from your ear/, 'face-pull': /no arching back/, 'band-pull-apart': /ribs down/, 'rear-delt-fly': /head clear/,
  curl: /wrists straight/, ohp: /knees soft/,
};
test('Q: "How do I keep this one safe?" The notes that were only on the drawings are in the words now', () => {
  for (const [ex, note] of Object.entries(NOTES)) assert.match([...techView(ex).steps.map((s) => s.text), teachingFor(ex).more].join('\n'), note, ex);
});
