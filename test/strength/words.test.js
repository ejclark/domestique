import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLine, targetText, rirText, clock, speechFor, nextText, finishLine, weightText, gearStep } from '../../src/strength/words.js';

const step = { kind: 'work', name: 'Curl', load: 'each', set: 2, of: 3, reps: 8, weight: 25, rir: [0, 1] };

test('the spoken target reads "Set 2 of 3, 8 reps at 25 pounds"', () => {
  assert.equal(setLine(step), 'Set 2 of 3, 8 reps at 25 pounds');
  assert.equal(setLine({ ...step, load: 'body', weight: 0 }), 'Set 2 of 3, 8 reps, bodyweight');
  assert.equal(setLine({ ...step, kind: 'warmup', set: 1, of: 2 }), 'Warm-up 1 of 2, 8 reps at 25 pounds');
});

test('the screen says what the weight number means', () => {
  assert.equal(weightText({ load: 'each', weight: 25 }), '25 lb each hand');
  assert.equal(weightText({ load: 'one', weight: 35 }), '35 lb dumbbell');
  assert.equal(weightText({ load: 'bar', weight: 95 }), '95 lb on the bar');
  assert.equal(targetText(step), '8 reps × 25 lb each hand');
});

test('reps-in-reserve aims: compounds stop short, isolation may go close', () => {
  assert.equal(rirText({ ...step, rir: [1, 3] }), 'Stop while you could still do 1 to 3 more good reps');
  assert.equal(rirText(step), 'Go close: 0 to 1 reps left in the tank');
  assert.match(rirText({ kind: 'warmup' }), /easy/i);
});

test('rest clock', () => {
  assert.equal(clock(90), '1:30');
  assert.equal(clock(9), '0:09');
  assert.equal(clock(0), '0:00');
});

test('every session event the page plays has a line or a sound', () => {
  const next = { ...step, set: 3, name: 'Curl' };
  assert.equal(speechFor({ type: 'heads-up', sec: 10, next }).say, 'Curl. Set 3 of 3, 8 reps at 25 pounds.');
  assert.equal(speechFor({ type: 'rest-start', sec: 90, ask: true, next, move: false }).say, 'Rest 90 seconds.');
  assert.match(speechFor({ type: 'rest-start', sec: 15, ask: true, next: { ...next, name: 'Row' }, move: true }).say, /^Row\. Set 3 of 3/);
  assert.equal(speechFor({ type: 'tick', n: 3 }).chime, 'tick');
  assert.equal(speechFor({ type: 'go' }).chime, 'lift', 'its own sound: rest is over, heard from the bench');
  assert.equal(speechFor({ type: 'set-long', step }).chime, 'heads');
  assert.equal(speechFor({ type: 'go' }).say, 'Go.');
  assert.match(speechFor({ type: 'set-start', step }).say, /^Curl\. Set 2 of 3, 8 reps at 25 pounds\. Leave 0 or 1 in the tank/);
  assert.equal(speechFor({ type: 'nope' }), null);
});

test('P-41: how close to stop is said once a lift, and again only when it is closer than ever (direct and dry, Dec 24)', () => {
  assert.equal(speechFor({ type: 'go', step: { ...step, set: 1, rir: [1, 3] } }).say, 'Go. Leave 1 to 3 in the tank.');
  assert.equal(speechFor({ type: 'go', step }).say, 'Go. Leave 0 or 1 in the tank.');
  assert.equal(speechFor({ type: 'go', step: { ...step, rir: [1, 3] } }).say, 'Go.');
  assert.equal(speechFor({ type: 'go', step: { ...step, set: 1, rir: [1, 2], assume: true } }).say, 'Go.', 'where they always stop');
  assert.equal(speechFor({ type: 'go', step: { kind: 'warmup', reps: 10 } }).say, 'Go.');
});

test('next-time words for up, hold and maxed lifts', () => {
  const ex = { load: 'one', high: 12 };
  assert.equal(nextText({ action: 'up', from: 35, weight: 40, reps: 8 }, ex), 'Up next time: 35 lb dumbbell → 40 lb dumbbell, aim for 8 reps');
  assert.equal(nextText({ action: 'hold', from: 35, weight: 35, reps: 11, why: 'short' }, ex), 'Same weight next time (35 lb dumbbell), aim for 11 reps');
  assert.match(nextText({ action: 'hold', from: 35, weight: 35, reps: 12, why: 'too-close' }, ex), /closer to failure than planned/);
});

test('the ceiling ladder in words: range to 20, then 3 s lowering, then the harder lift, else a set', () => {
  const ex = { load: 'each', high: 12 };
  assert.equal(nextText({ action: 'max', stage: 'reps', from: 52.5, weight: 52.5, reps: 13, high: 20 }, ex), 'Every set hit 12 at the heaviest weight (52.5 lb each hand): next time the range goes to 20, aim for 13 reps, same weight');
  assert.match(nextText({ action: 'max', stage: 'tempo', from: 52.5, weight: 52.5, reps: 8 }, { load: 'each', high: 20 }), /lower over 3 seconds, back to 8 reps/);
  assert.equal(nextText({ action: 'max', stage: 'harder', from: 52.5, weight: 90, reps: 8, toName: 'EZ-bar floor press', toLoad: 'ez' }, { load: 'each', high: 20 }), 'Every set hit 20 at the heaviest weight (52.5 lb each hand): next time move to EZ-bar floor press, start at 90 lb total on the EZ bar');
  assert.match(nextText({ action: 'max', stage: 'set', from: 3, weight: 3, reps: 15 }, { load: 'band', high: 20 }), /hit 20 at the heaviest weight \(both bands\): next time add a set/);
  assert.match(nextText({ action: 'max', stage: 'reps', from: 0, weight: 0, reps: 13, high: 20 }, { load: 'body', high: 12 }), /^Every set hit 12: next time the range goes to 20/);
});

test('home kit loads in words: EZ bar, leg attachment plates, bands, per-side reps, slow lowering', () => {
  assert.equal(weightText({ load: 'ez', weight: 85 }), '85 lb total on the EZ bar');
  assert.equal(weightText({ load: 'plates', weight: 20 }), '20 lb of plates');
  assert.equal(weightText({ load: 'band', weight: 2 }), 'heavy band');
  const split = { kind: 'work', load: 'each', set: 1, of: 3, reps: 10, weight: 25, side: true, tempo: true };
  assert.equal(targetText(split), '10 reps each side × 25 lb each hand · lower over 3 s');
  assert.equal(setLine(split), 'Set 1 of 3, 10 reps each side at 25 pounds, 3 seconds down');
  assert.equal(setLine({ ...split, load: 'band', weight: 1, side: false, tempo: false }), 'Set 1 of 3, 10 reps with the medium band');
});

test('wrap-up line', () => {
  assert.equal(finishLine({ setsDone: 18, minutes: 28, upCount: 1 }), '18 sets in 28 minutes. 1 lift goes up next time.');
  assert.equal(finishLine({ setsDone: 4, minutes: 1, upCount: 0 }), '4 sets in 1 minute. Same weights next time, a rep more.');
});

test('P-197: picture start lines spell out the EZ-bar total and the plates on each peg', async () => {
  const { startText } = await import('../../src/strength/words.js');
  const { startLine } = await import('../../src/strength/card.js');
  assert.equal(startText({ load: 'ez', weight: 30 }), 'Start: about 30 lb total (20 lb bar + 5 each side)', 'beginners read "30 lb on the EZ bar" as plates only');
  assert.equal(startText({ load: 'ez', weight: 20 }), 'Start: about 20 lb total (empty 20 lb bar)');
  assert.equal(startText({ load: 'ez', weight: 85 }), 'Start: about 85 lb total (20 lb bar + 25+5+2.5 each side)');
  assert.equal(startText({ load: 'plates', weight: 10 }), 'Start: 5 lb on each peg');
  assert.equal(startText({ load: 'plates', weight: 0 }), 'Start: 0 lb of plates');
  assert.equal(startText({ load: 'each', weight: 15 }), 'Start: 15 lb each hand');
  const long = startLine(startText({ load: 'ez', weight: 85 }));
  assert.ok(long.size < 11 && long.size * 0.6 * 44 <= 184, 'a long line shrinks to fit the 200-wide card');
  assert.equal(startLine('Start: 15 lb each hand').size, 11);
});

test('P-197: a saved kit without a plates list still gets plate words', async () => {
  const { startText } = await import('../../src/strength/words.js');
  assert.equal(startText({ load: 'ez', weight: 30 }, { ezBar: 20 }), 'Start: about 30 lb total (20 lb bar + 5 each side)');
  assert.equal(startText({ load: 'plates', weight: 10 }, {}), 'Start: 5 lb on each peg');
});

test('round 4: a move can name its own too-heavy sign; the face pull waits for a door anchor', async () => {
  const { safety, LOAD_RULE } = await import('../../src/strength/card.js');
  const base = { bail: 'press' };
  assert.equal(safety(base, 'mistake'), `Too heavy? ${LOAD_RULE}`);
  assert.equal(safety({ ...base, tooHeavy: 'elbows flare or the dumbbells wobble: 2.5 lb lighter.' }, 'mistake'), 'Too heavy? elbows flare or the dumbbells wobble: 2.5 lb lighter.');
  const { resolveDay } = await import('../../src/strength/program.js');
  const { DEFAULT_KIT } = await import('../../src/strength/library.js');
  const b = resolveDay('f3b', { kit: DEFAULT_KIT }).items.map((i) => i.ex);
  assert.ok(!b.includes('face-pull') && b.includes('rear-delt-fly'), 'no anchor strap in the kit: rear-delt fly instead');
  assert.ok(resolveDay('f3b', { kit: { ...DEFAULT_KIT, anchor: true } }).items.some((i) => i.ex === 'face-pull'));
});

test('round 4 engine: own too-heavy line without a bail flag; a long EZ start splits onto the caption', async () => {
  const { safety, capLines, CAP_LINES, SAFE_LINES, splitStart, scene, firstSetup } = await import('../../src/strength/card.js');
  const { MOVES } = await import('../../src/strength/technique.js');
  const m = { tooHeavy: 'hips lift: fewer plates on the pegs.' };
  assert.equal(safety(m, 'mistake'), 'Too heavy? hips lift: fewer plates on the pegs.');
  assert.equal(safety(m, 'start'), '');
  assert.equal(capLines(m), CAP_LINES + SAFE_LINES);
  assert.deepEqual(splitStart('Start: 50 lb total (20 lb bar + 10+5 each side)'), { total: 'Start: 50 lb total', plates: '20 lb bar + 10+5 each side' });
  assert.equal(splitStart('Start: 15 lb each hand'), null);
  const texts = scene(MOVES['ez-curl'], firstSetup(MOVES['ez-curl']), { start: 'Start: 30 lb total (20 lb bar + 5 each side)' }).filter((p) => p.k === 'text');
  const startP = texts.find((p) => p.lead === 'Start:');
  const plates = texts.find((p) => p.lead === 'Plates:');
  if (plates) { assert.equal(startP.s.trim(), '30 lb total'); assert.equal(startP.size, 11); assert.match(plates.s, /20 lb bar \+ 5 each side/); }
  else assert.match(startP.s, /20 lb bar/, 'no room in the caption: the whole line, shrunk');
});

test('round 10: the start line carries the plan\'s sets and reps; EZ plates still split onto the caption', async () => {
  const { withReps } = await import('../../src/strength/render.js');
  const { splitStart } = await import('../../src/strength/card.js');
  assert.equal(withReps('Start: 15 lb each hand', '3 × 8-12 each side'), 'Start: 15 lb each hand · 3 × 8-12 each side');
  const ez = withReps('Start: 30 lb total (20 lb bar + 5 each side)', '3 × 10-12');
  assert.equal(ez, 'Start: 30 lb total · 3 × 10-12 (20 lb bar + 5 each side)');
  assert.deepEqual(splitStart(ez), { total: 'Start: 30 lb total', reps: '3 × 10-12', plates: '20 lb bar + 5 each side' });
  assert.deepEqual(splitStart('Start: 15 lb each hand · 3 × 8-12 each side'), { total: 'Start: 15 lb each hand', reps: '3 × 8-12 each side' });
});

test('Q: "8 becomes 20 and only a number moves." Every change of weight or gear is a step for the hands, true to what is in them', () => {
  const kit = { dumbbells: true, lightdb: true, ezBar: 20 };
  const each = (weight) => ({ ex: 'db-bench', load: 'each', weight });
  const one = (weight) => ({ ex: 'row', load: 'one', weight });
  assert.equal(gearStep(null, each(8), kit), 'Get the fixed pair of 8s.');
  assert.equal(gearStep(each(8), each(20), kit), 'Put the 8s down. Dial both dumbbells to 20 lb.');
  assert.equal(gearStep(each(20), each(20), kit), '');
  assert.equal(gearStep(each(20), one(17.5), kit), 'Put both back in their cradles. Dial one dumbbell to 17.5 lb.');
  assert.equal(gearStep(one(17.5), each(17.5), kit), 'Get the second dumbbell and dial it to 17.5 lb too.', 'the other one still says 20');
  assert.equal(gearStep(each(17.5), each(8), kit), 'Put both back in their cradles. Get the fixed pair of 8s.');
  assert.equal(gearStep(each(8), { load: 'body', weight: 0 }, kit), 'Put the 8s down.');
  assert.match(gearStep(each(20), { load: 'ez', weight: 40 }, kit), /^Put both back in their cradles\. Load the bar on the floor: 20 lb empty bar \+ 10 each side\. Clips on both ends\.$/);
});
