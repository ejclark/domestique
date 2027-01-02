/** Right beside wrong on a how-to page (src/lift-pair.ts, tools/lifter3d/how/pair.ts): the lines are his own body's, right says right, wrong says wrong, and he is whole in every place it can stand in. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceOf, lineAt } from '../../src/lift-pair.ts';
import { HOW } from '../../src/lifter3d/how/index.ts';
import { PAIRS, SAMPLES, pairOf } from '../../tools/lifter3d/how/pair.ts';
import { readBody } from '../../tools/lifter3d/body.mts';
import { LIFTS, loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { sub } from '../../src/lifter3d/maths.ts';
import { SHEETS } from '../../tools/strength/sheets.ts';
import { mistakeOf } from '../../tools/lifter3d/mistakes.mts';
import { report } from '../../tools/lifter3d/lifts/measure.mts';

const body = await readBody(), made: Record<string, Awaited<ReturnType<typeof pairOf>>> = Object.fromEntries(await Promise.all(Object.keys(PAIRS).map(async (id) => [id, await pairOf(id, body)]))), PLACES = [[186, 660], [160, 490], [380, 380], [330, 660], [800, 420], [300, 370]];
/** How far a line's middle is from the straight one between its ends, and how steep it is: share of its length, degrees. */
const steep = ([x, y, ...rest]) => (Math.atan2(rest.at(-1) - y, rest.at(-2) - x) * 180) / Math.PI;
const bend = (l) => { const [x, y] = l, [u, v] = l.slice(-2), long = Math.hypot(u - x, v - y); let most = 0; for (let i = 2; i < l.length; i += 2) most = Math.max(most, Math.abs((u - x) * (l[i + 1] - y) - (v - y) * (l[i] - x)) / long); return most / long; };

test('every lift that has a pair has its lines as he moves today (else film it again: node tools/lifter3d/how.mts)', () => {
  for (const [id, { start, check, box, ...lines }] of Object.entries(made)) if (HOW[id].pair) {
    assert.deepEqual(JSON.parse(readFileSync(new URL(`../../src/lifter3d/how/${id}-pair.json`, import.meta.url), 'utf8')), JSON.parse(JSON.stringify(lines)), id); assert.deepEqual(HOW[id].pair.box, box, id);
  }
});
test('Q: when does it go wrong? The two start exactly alike; the wrong one folds into it on the way out, is all the way there where he stands still, and comes back out', () => {
  for (const [id, { fold, right, wrong }] of Object.entries(made)) {
    assert.equal(right.length, SAMPLES); assert.equal(fold[0], 100, id); const alike = fold.flatMap((f, i) => (f === 0 ? [i] : [])); assert.ok(alike.length > SAMPLES / 5, `${id}: alike for ${alike.length} of ${SAMPLES}`); assert.notDeepEqual(right[0], wrong[0], id);
    for (const i of alike) { const [r, w] = [right[i][0], wrong[i][0]]; assert.deepEqual([w.slice(0, 2), w.slice(-2)], [r.slice(0, 2), r.slice(-2)], `${id} ${i}`); assert.ok(bend(w) < 0.01, `${id} ${i}: straight too`); }
  }
});
test('Q: how far may my elbows go out? The range stands there as a slice, from the sheet: he is in it when he does it right, out of it when wrong', () => {
  assert.deepEqual(Object.keys(made).filter((id) => !made[id].slices && PAIRS[id].measure !== 'backBend'), [], 'only a back has no range: straight is straight');
  for (const id of Object.keys(made).filter((x) => made[x].slices)) { const { right, wrong } = made[id].slices; for (const s of right[0]) assert.ok(s[8] >= 90, `${id} right: ${s[8]}`); for (const s of wrong[0]) assert.equal(s[8], 0, `${id} wrong`); }
});
/** Is the end of a line between the two edges of its slice, in the picture's own numbers? By which side of each edge it is on, so it shares nothing with how the light was worked out. Under 0 outside, else how far inside, thousandths. */
const inside = ([tx, ty, ax, ay, mx, my, bx, by], line) => { const ends = [line.slice(0, 2), line.slice(-2)].sort(([x, y], [u, v]) => Math.hypot(x - tx, y - ty) - Math.hypot(u - tx, v - ty)), [x, y] = ends[1], side = (ex, ey, px, py) => ((ex - tx) * (py - ty) - (ey - ty) * (px - tx)) / Math.hypot(ex - tx, ey - ty); return Math.min(...[[ax, ay], [bx, by]].map(([ex, ey]) => side(ex, ey, x, y) * Math.sign(side(ex, ey, mx, my)))); };
test('Q: when does the slice turn green? When the line that is drawn is inside it, not a moment before, all through the rep; and never on the one who is going wrong', () => {
  for (const [id, m] of Object.entries(made)) if (m.slices) for (const kind of ['right', 'wrong']) m.slices[kind].forEach((all, i) => all.forEach((s, a) => {
    const deep = inside(s, m[kind][i][a]), at = `${id} ${kind} ${i}: lit ${s[8]}, ${deep.toFixed(1)} inside`; if (deep < -1) assert.equal(s[8], 0, at); if (deep > 6 && (kind === 'right' || !m.fold[i])) assert.equal(s[8], 100, at); if (kind === 'wrong' && m.fold[i] === 100) assert.equal(s[8], 0, at);
  }));
});
/** What else the whole ruler finds on a man who is all the way in his mistake, and why that is the same mistake and not a second one. */
const COMES_ALONG = {
  'close-press': { 'travel at 1': 'the hands go out with the elbows', 'handDownTorso at 1': 'and up level with the shoulders', 'shoulder turns in too far': 'at the start of the rep, where he is not in it yet' },
  'hammer-curl': { 'armOffHang at 0,1': 'the same upper arm, from plumb', 'elbow wanders': 'the elbow is what swings', 'the weight jerks': 'it goes a third farther in the same time' },
  row: { 'L wrist bends': 'four degrees more on the hand he leans on', 'L wrist bends back too far': 'the same four degrees' },
};
/** The other lifts, by the kind of line: what the ruler also finds, and why it is the same mistake. `ruler` words are mistakes.mts's, without their sides. */
const FARTHER = 'the weight jerks', SAME = {
  armSway: ['armOffHang', 'elbow wanders', FARTHER], // the same upper arm, from plumb; the elbow is what swings
  torsoSway: ['torsoLean', 'foot slides', 'hand or foot misses its mark', FARTHER], // the same trunk, from upright; his feet give six millimetres as his hips tip
  torsoLean: ['torsoSway', 'travel', 'balance', 'elbow wanders', 'hips move', 'ankle folds too far'], // the weights hang from shoulders that went along, and what he carries is farther out
  heelUp: ['foot slides'], // the heel is what goes up
  backBend: ['elbow wanders', 'foot slides', 'wrist tips to the little finger too far'], armToTorso: [FARTHER], kneeBend: [], kneeOverFoot: [], thighOverLevel: [], elbowBend: ['handFromChest', FARTHER], hipBend: ['torsoLean', 'torsoSway', 'hips move'], // his hips are what lifts, and the trunk is the other half of that fold
  handDownTorso: ['armSway', 'elbow wanders', FARTHER], // the bar comes to his face because the upper arms come up with it
}, ONLY = { // and what is one lift's own
  'incline-press': ['travel', 'handDownTorso'], // the weights go out and up with the elbows, as on the close press
  'cs-row': ['travel'], 'reverse-crunch': ['backBend'], // hips that stay down don't curl either
  kickback: ['armSway', 'armOffHang'], 'face-pull': ['elbowBend', 'foreOffUpright'], // a row's arm
  triceps: ['torsoLean', 'torsoSway'], // an arch off a pad takes the ribs along
  'incline-curl': ['elbowBehind', 'handleOffAcross'], 'preacher-curl': ['foreOffUpright'],
}, FIRST = ['close-press', 'hammer-curl', 'lateral-raise', 'row', 'rdl', 'db-bench', 'leg-extension'];
test('Q: is that the only thing he does wrong, on every other lift? Where the film has him in it, the ruler finds his one mistake and what goes with it', async () => {
  await loadLifts(); for (const id of Object.keys(PAIRS).filter((x) => !FIRST.includes(x))) {
    const { measure } = PAIRS[id], m: { id: string, besides?: string[] } = mistakeOf(id), found = [...new Set(m.besides.map((x) => x.replace(/^[LR] /, '').split(/ at |:/)[0]))]; assert.ok(!SHEETS[id] || found.includes(measure), `${id}: his mistake isn't the one that is measured`);
    assert.deepEqual(found.filter((x) => x !== measure && !SAME[measure].includes(x) && !ONLY[id]?.includes(x)), [], id);
  }
});
/** The six with no sheet to hold him to: what of him has to stay where the good rep has it. (A sagging push-up also had its chest propped up, and no ruler said so.) */
const STAYS = { 'floor-press': ['hips', 'crown', 'knee', 'ankle', 'shoulder'], 'ez-floor-press': ['hips', 'crown', 'knee', 'ankle', 'shoulder'], 'push-up': ['shoulder', 'wrist', 'ankle'], 'seated-ohp': ['hips', 'knee', 'ankle'], ohp: ['knee', 'ankle'], 'ez-ohp': ['knee', 'ankle'] };
test('Q: and on a lift with no sheet? The rest of him is where the good rep has it, within two centimeters', () => {
  const none = Object.keys(PAIRS).filter((id) => !SHEETS[id]); assert.deepEqual(none.sort(), Object.keys(STAYS).sort());
  for (const id of none) { const show = perform(LIFTS[id], body); for (const k of [0, 0.5, 1]) { const [good, bad] = [0, 1].map((w) => show.by(k, 0, 1, null, 0, w).joints);
    for (const j of STAYS[id]) for (const [a, b] of good[j] ? [[good[j], bad[j]]] : ['L', 'R'].map((d) => [good[d][j], bad[d][j]])) { const off = Math.hypot(...a.map((v, i) => v - b[i])); assert.ok(off < 0.02, `${id} at ${k}: ${j} ${(off * 100).toFixed(1)} cm`); } } }
});
test('Q: is that the only thing he does wrong? Held to the whole of his sheet and to a real body, he misses what his line stands for and nothing besides', async () => {
  const own = ['close-press', 'hammer-curl', 'lateral-raise', 'row'], plain = (c) => c.replace(/^[LR] (?!wrist)/, ''); await loadLifts(own);
  for (const id of own) {
    const r = report({ ...LIFTS[id], pose: (k, o) => LIFTS[id].pose(k, { ...o, wrong: 1 }) }), had = new Set([...r.sheet, ...r.body].map((m) => plain(m.check))), its = r.sheet.filter((m) => m.check.startsWith(PAIRS[id].measure)); assert.ok(its.length, `${id}: his mistake isn't the one that is measured`);
    for (const m of its) had.delete(m.check); assert.deepEqual([...had].sort(), Object.keys(COMES_ALONG[id] ?? {}).filter((c) => !c.startsWith(PAIRS[id].measure)).sort(), id);
    const show = perform(LIFTS[id], body, { brace: false }), [good, bad] = [show.by(1), show.by(1, 0, 1, null, 0, 1)]; for (const d of id === 'row' ? ['L'] : ['L', 'R']) assert.ok(Math.hypot(...sub(good.joints[d].shoulder, bad.joints[d].shoulder)) < (id === 'row' ? 0.08 : 0.025), `${id}: his ${d} shoulder goes somewhere else`);
  }
});
/** A degree for his breathing: it moves his ribs a hair all through the rep. */
test('Q: is the one with the check really right? Through the whole rep he keeps to what his line stands for, by the sheet it is drawn from; the other one leaves it', () => {
  for (const [id, { check: { good: [least, most], at, way, right, wrong } }] of Object.entries(made)) {
    const counts = way.map((k) => (Array.isArray(at) ? k >= at[0] && k <= at[1] : Math.abs(k - at) < 0.02)); assert.ok(counts[0], id);
    right.forEach((now, i) => { if (counts[i]) for (const v of now) assert.ok(v >= least - 1 && v <= most + 1, `${id}: ${v.toFixed(1)} degrees where ${least} to ${most} is good, ${Math.round(way[i] * 100)}% of the way out`); });
    const plainly = { kneeOverFoot: 1, handDownTorso: 0.15 }[PAIRS[id].measure] ?? 4; for (const v of wrong[0]) assert.ok(v < least - plainly || v > most + plainly, `${id}: the wrong one is at ${v.toFixed(1)}, still inside ${least} to ${most}`);
  }
});
test('Q: which way do I go wrong? The deadlift\'s back is a straight line, the thigh on the leg extension tips, the elbows on a press go straight out, on a curl forward, on a raise over the shoulders, and the chest on the row comes up', () => {
  const { rdl, 'db-bench': bench, 'leg-extension': leg } = made;
  assert.equal(rdl.right[0][0].length, 4, 'two ends: straight'); assert.ok(bend(rdl.wrong[0][0]) > 0.02);
  const off = (l) => Math.min(Math.abs(steep(l)), 180 - Math.abs(steep(l))); // from level
  assert.ok(off(bench.wrong[0][0]) < 15, `${off(bench.wrong[0][0])}`); assert.ok(off(bench.right[0][0]) > off(bench.wrong[0][0]) + 20);
  assert.ok(Math.abs(steep(leg.right[0][0]) - steep(leg.wrong[0][0])) > 8);
  const { 'close-press': close, 'hammer-curl': curl, 'lateral-raise': raise, row } = made; assert.ok(off(close.wrong[0][0]) < 20); assert.ok(off(close.right[0][0]) > off(close.wrong[0][0]) + 25);
  assert.ok(off(curl.right[0][0]) > 75); assert.ok(off(curl.wrong[0][0]) < 50); for (const [i, end] of [[0, 'one arm'], [1, 'the other']] as const) { const up = (l) => l[1] - l.at(-1); assert.ok(Math.abs(up(raise.right[0][i])) < 15, end); assert.ok(up(raise.wrong[0][i]) > 50, end); }
  assert.ok(off(row.wrong[0][0]) > off(row.right[0][0]) + 12);
});
test('what teaches is whole in every place: tall, wide, square, on a phone or a TV, and never seen past the sides of the film where he is', () => {
  for (const [id, { box: [l, t, r, b] }] of Object.entries(made)) for (const [w, h] of PLACES) {
    const [x, y, wide, high] = sourceOf([l, t, r, b], w, h), a = `${id} ${w}x${h}`; assert.ok(x <= l + 1e-9 && y <= t + 1e-9 && x + wide >= r - 1e-9 && y + high >= b - 1e-9, a); assert.ok(Math.abs(wide / high - w / h) < 1e-9, a);
    if (high <= 1) assert.ok(y >= 0 && y + high <= 1 + 1e-9, a); if (wide <= 1) assert.ok(x >= 0 && x + wide <= 1 + 1e-9, a);
  }
});
test('a line goes evenly from one written moment to the next, also over the end of the round', () => {
  const times = [[[0, 0, 10, 0]], [[0, 10, 10, 10]]]; assert.deepEqual(lineAt(times, 0.25), [[0, 5, 10, 5]]); assert.deepEqual(lineAt(times, 0.75), [[0, 5, 10, 5]]); assert.deepEqual(lineAt(times, 1), times[0]);
});
