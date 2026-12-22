/** Saved data that changes shape, and a version that can't carry a ride (ADR 0066). The steps here are made up; the app has none yet. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bringUp, CARRIES_FROM, formOf, goesOn, UNDER_WAY } from '../src/form.js';
import { RideLog } from '../src/ride-log.js';
import { memoryRows, records } from '../src/saved.js';
import { memoryStorage } from '../src/strength/store.js';

const STEPS = [(d) => ({ ...d, watts: d.power }), (d) => ({ ...d, watts: d.watts * 10 })];

test('older data is brought up one form at a time; today’s and a newer version’s are left as they are', () => {
  assert.equal(formOf(STEPS), 3);
  assert.deepEqual(bringUp({ power: 2 }, STEPS), { power: 2, watts: 20, form: 3 }, 'no form is form 1');
  assert.deepEqual(bringUp({ watts: 2, form: 2 }, STEPS), { watts: 20, form: 3 });
  for (const d of [{ watts: 2, form: 3 }, { watts: 2, form: 4 }]) assert.deepEqual(bringUp(d, STEPS), d);
  assert.equal(bringUp(null, STEPS), null);
});

test('a ride goes on in a version that can read its form, and in any from before versions said', () => {
  assert.deepEqual([goesOn({}, 1), goesOn({ carries: 1 }, 1), goesOn({ carries: 2 }, 1), goesOn({ carries: 2 }, 2), goesOn({ carries: 1 }, 2)], [true, true, false, true, true]);
  assert.ok(CARRIES_FROM >= 1 && CARRIES_FROM <= formOf(UNDER_WAY), 'this version carries its own rides');
});

test('rides and rows say their form, and a row an older page hands back never loses a newer one', async () => {
  const s = memoryStorage();
  const log = new RideLog(s);
  log.start(1000, 'dev');
  log.save();
  assert.equal(RideLog.loadSaved(s).form, formOf(UNDER_WAY));
  const rows = records('lift', { rows: memoryRows() });
  assert.equal((await rows.put({ id: 1 })).form, 1);
  assert.equal((await rows.put({ id: 1, form: 4 })).form, 4);
});

test('the build says which rides it carries, by the number in src/form.js', () => {
  const out = mkdtempSync(join(tmpdir(), 'domestique-build-'));
  const root = fileURLToPath(new URL('..', import.meta.url));
  try {
    execFileSync('bash', [join(root, '.github/workflows/build-site.sh'), root, out, 'abcdef0123'], { stdio: 'pipe' });
    const told = JSON.parse(readFileSync(join(out, 'version.json'), 'utf8'));
    assert.match(told.version, /^abcdef0 \d{4}-/);
    assert.equal(told.carries, CARRIES_FROM);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
