/** Simulated riders and the page audit, every push: both ran only at night until Dec 29, where a red one stopped nothing (ADR 0117). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { drops, DROP } from '../../tools/ux-eval/riders.mjs';
import { replay } from '../../tools/replay/replay.mjs';

test('a persona losing more than the allowed points of time in band is a drop; within it is not', () => {
  const base = { 'vo2/power': { steady: 74, eager: 39 } };
  assert.equal(DROP, 5);
  assert.deepEqual(drops({ 'vo2/power': { steady: 69, eager: 39 } }, base), []); // exactly 5 down: allowed
  assert.deepEqual(drops({ 'vo2/power': { steady: 68, eager: 45 } }, base), ['vo2/power steady: time in band 74% → 68%']);
  assert.deepEqual(drops({}, base), ['vo2/power steady: time in band 74% → -%', 'vo2/power eager: time in band 39% → -%']);
});

/** '' only when it ran and passed: a tool that crashes says so on stderr and prints nothing else. */
const holds = (...a) => { try { execFileSync('node', a, { cwd: new URL('../../', import.meta.url), stdio: 'pipe' }); return ''; } catch (e) { return `exit ${e.status ?? e.signal}\n${e.stdout}${e.stderr}`; } };
test('a tool that crashes, or is gone, does not pass', () => {
  assert.match(holds('-e', 'throw new Error("boom")'), /^exit 1\n[^]*boom/);
  assert.match(holds('tools/ux-eval/not-there.mjs'), /^exit 1\n/);
});
test('no simulated rider keeps the target worse than before, and every answer is still on the screen', () => {
  assert.equal(holds('tools/ux-eval/riders.mjs'), '');
});
test('the page audit has nothing of severity 3 or 4', () => {
  assert.equal(holds('tools/audit/run.mjs'), '');
});
test('F-10: by heart rate, a rider who does as told is never left in long silence off the target, a whole interval ride long', () => {
  const { silentOutSec } = replay({ plan: 'vo2', mode: 'hr', persona: 'steady' }).score;
  assert.ok(silentOutSec <= 60, `${silentOutSec} s off the target with nothing said, all of the ride together (42 on Dec 29)`);
});
