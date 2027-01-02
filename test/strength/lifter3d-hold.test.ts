/** The line or angle to hold is where he really is, is up one at a time, and only the sheet gives it a number. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLD, holdTime, sourcedRange } from '../../src/lifter3d/hold.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { SPOTS } from '../../src/lifter3d/spots.ts';
import { drifting, FINE } from '../../src/lifter3d/drift.ts';
import { pressing } from '../../src/lifter3d/lifts/family-presses.ts';
import { swingClock } from '../../src/lifter3d/swing.ts';
import { readBody } from '../../tools/lifter3d/body.mts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { whereIs } from '../../src/lifter3d/lifts/where.ts';
import { sub, unit, dot, deg } from '../../src/lifter3d/maths.ts';
import { files } from '../../tools/ci/files.mts';

const at = (p) => new URL(`../../src/${p}`, import.meta.url), body = await readBody();
const goes = async (id) => { const lift = (await loadLifts([id]))[id], show = perform(lift, body), gear = (k) => { const s = show.by(k); return Object.fromEntries((lift.gear ?? []).map((g) => [g.kind, whereIs(g, s, k)])); }; return { show, gear, all: { start: show.by(0), far: show.by(1), gear: { start: gear(0), far: gear(1) } } }; };

test('every lift says what to hold, and a number comes only from a sheet with a source', async () => {
  for (const f of files(/^src\/lifter3d\/lifts\/[^/]*\.ts$/, /\/(family|index|kit|move|gear|where|skin|hands|green|strip|brace|shades)[^/]*$/)) { const id = f.slice(f.lastIndexOf('/') + 1, -3); assert.ok(HOLD[id]?.keep, `${id} has nothing to hold`); }
  assert.deepEqual(sourcedRange('floor-press', null), null);
  const bench = (await import(at('strength/technique-sheets/db-bench.ts').href)).default, r = sourcedRange('db-bench', bench); assert.deepEqual([r.min, r.max], [45, 70]);
  assert.equal(sourcedRange('db-bench', { checks: [{ at: 1, measure: 'armToTorso', min: 1, max: 2, backing: 'ours', src: [] }] }), null);
});
test('every lift has a name to show, the app\'s own', () => {
  const NAMELESS = []; // drawn in 3D, not in the app's library yet; off the list once it is
  assert.deepEqual([...new Set([...Object.keys(HOLD), ...Object.keys(SPOTS)])].filter((id) => !EXERCISES[id]?.name), NAMELESS);
});
test('the squat line is the path the weight really takes, and the thighs really end on the level line', async () => {
  const { gear, all } = await goes('goblet-squat'), [path, thighs] = HOLD['goblet-squat'].show, [[hi, lo]] = path.mark(all).holds;
  assert.ok(Math.abs(hi[0] - lo[0]) < 1e-9 && hi[1] > lo[1]); for (let k = 0; k <= 1; k += 0.05) { const p = gear(k).bell.at; assert.ok(Math.abs(p[0] - hi[0]) < 0.02, `the weight is off its line at ${k}`); assert.ok(p[1] < hi[1] + 0.001 && p[1] > lo[1]); }
  const [[a, b]] = thighs.mark(all, 10).holds, { hip, knee } = all.far.joints.L; assert.equal(a[1], b[1]); assert.ok(Math.abs(hip[1] - a[1]) < 0.02 && Math.abs(knee[1] - a[1]) < 0.02, 'his thighs are not level at the bottom');
});
/** What is said at a spot, and the light drawn there with it. */
type Said = { line: string, mark: (s?: object, gear?: object) => Marked, bad?: boolean, drift?: number };
type Marked = { holds?: number[][][], fills?: { tone: string }[], edges?: number[][][], signs?: { ok: boolean }[], sore?: boolean };
const elbowsOut = (s) => deg(Math.acos(dot(unit(sub(s.joints.hips, s.joints.neck)), unit(sub(s.joints.L.elbow, s.joints.L.shoulder)))));
test('the elbow angle in the lesson is the one the words say, the range is the sheet\'s, and drifting really goes too wide', async () => {
  const plain = (await loadLifts(['incline-press']))['incline-press'], d = drifting('incline-press', plain, pressing), show = perform(d.lift, body), [halfway, tooWide, back]: Said[] = SPOTS['incline-press'].spots[1].say;
  const right = show.by(1); assert.ok(Math.abs(elbowsOut(right) - 45) < 3, `he shows ${elbowsOut(right)} and the words say 45`); assert.ok(!halfway.mark(right).sore); d.set(1); const off = show.by(1); d.set(0);
  assert.ok(elbowsOut(off) > 85); const m = tooWide.mark(off); assert.ok(m.sore && m.fills.some((f) => f.tone === 'bad')); assert.ok(m.edges.length === 2 && m.signs.filter((x) => !x.ok).length === 2 && m.signs.filter((x) => x.ok).length === 2, 'right and wrong must show without color'); assert.ok(halfway.mark(right).signs.every((x) => x.ok) && !halfway.mark(right).edges.length); assert.ok(tooWide.bad && !/injur|damage|tear/i.test(tooWide.line)); assert.equal(back.drift, 0);
  for (const id of ['db-bench', 'incline-press']) { const sheet = (await import(at(`strength/technique-sheets/${id}.ts`).href)).default, r = sourcedRange(id, sheet); assert.deepEqual([r.min, r.max], [FINE.min, FINE.max]); }
});
test('the number on the bench is the notch it stands in', async () => { const lift = (await loadLifts(['incline-press']))['incline-press'], { line, mark }: Said = SPOTS['incline-press'].spots[0].say[0], [level, pad] = mark().holds.map(([a, b]) => unit(sub(b, a))); assert.equal(line, `Bench ${lift.bench.incline}°`); assert.ok(Math.abs(deg(Math.acos(dot(level, pad))) - lift.bench.incline) < 0.01); });
test('one line at a time, never while the camera is away, never in the clean end of the rep', () => {
  const rep = 4.2, far = 2.2, shows = HOLD['goblet-squat'].show, c = swingClock({ rep, before: 0, spots: [{ when: 0, say: [{ line: 'a' }] }, { when: far, say: [{ line: 'b' }] }], holds: (reps) => shows.map((h) => holdTime(h, { rep, far, reps })) }), seen = new Set();
  for (let t = 0; t < c.length; t += 1 / 30) { const m = c.at(t); if (m.show > 0) { assert.ok((m.line == null) !== (m.hold == null)); if (m.hold != null) { seen.add(m.hold); assert.equal(m.go, 0); } } } assert.equal(seen.size, 2); assert.equal(c.at(c.length - 0.5).show, 0);
});
