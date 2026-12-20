/** Context budget (tools/metrics/context.mjs): what a builder is pointed at in LESSONS.md, and the efficiency values. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulesIndex, lastEntries, lessonsLoad, values, ROLES } from '../tools/metrics/context.mjs';

const WITH = '# Lessons\n\nIntro.\n\n## Rules (read first)\n- One.\n- Two.\n\n## A (Dec 1)\nx\n\n## B (Dec 2)\ny\n';
const WITHOUT = '# Lessons\n\n## A (Dec 1)\nx\n\n## B (Dec 2)\ny\n\n## C (Dec 3)\nz\n\n## D (Dec 4)\nw\n';

test('a builder loads the Rules index when there is one, else the last 3 entries', () => {
  assert.equal(rulesIndex(WITH), '## Rules (read first)\n- One.\n- Two.\n\n');
  assert.equal(rulesIndex(WITHOUT), null);
  assert.equal(lastEntries(WITHOUT), '## B (Dec 2)\ny\n\n## C (Dec 3)\nz\n\n## D (Dec 4)\nw\n');
  assert.equal(lessonsLoad(WITH).name, 'LESSONS.md (Rules index)');
  assert.equal(lessonsLoad(WITHOUT).name, 'LESSONS.md (last 3 entries)');
  assert.equal(rulesIndex('## Rules\n- Only.\n'), '## Rules\n- Only.\n', 'an index at the end of the file');
});

test('values: one always_loaded_bytes per role, null when not measured', () => {
  assert.deepEqual(ROLES, ['builder', 'rider', 'reviewer']);
  assert.deepEqual(values({ builder: { bytes: 5 }, rider: { bytes: 7 } }), { always_loaded_bytes_builder: 5, always_loaded_bytes_rider: 7, always_loaded_bytes_reviewer: null });
  assert.deepEqual(values(null), { always_loaded_bytes_builder: null, always_loaded_bytes_rider: null, always_loaded_bytes_reviewer: null });
});
