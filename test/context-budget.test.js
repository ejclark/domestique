/** Context budget (tools/metrics/context.mjs): what a builder is pointed at in LESSONS.md, and the efficiency values. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rulesIndex, lastEntries, lessonsLoad, values, ROLES, tasksIn, bytesPerTask } from '../tools/metrics/context.mjs';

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

test('values: one always_loaded_bytes per role and the rider\'s bytes per task, null when not measured', () => {
  assert.deepEqual(ROLES, ['builder', 'rider', 'reviewer']);
  assert.deepEqual(values({ builder: { bytes: 5 }, rider: { bytes: 7, bytes_per_task: 3 } }), { always_loaded_bytes_builder: 5, always_loaded_bytes_rider: 7, always_loaded_bytes_reviewer: null, rider_bytes_per_task: 3 });
  assert.deepEqual(values(null), { always_loaded_bytes_builder: null, always_loaded_bytes_rider: null, always_loaded_bytes_reviewer: null, rider_bytes_per_task: null });
});

test('rider bytes per task (ADR 0029): the largest batch split over its tasks, plus the shared preamble once', () => {
  assert.equal(tasksIn('Head\n\n# Task a\nx\n\n# Task b\ny\n# Taskless\n'), 2);
  assert.equal(bytesPerTask({ batch: 45000, tasks: 15, preamble: 1600 }), 4600);
  assert.equal(bytesPerTask({ batch: 1000, tasks: 3, preamble: 0 }), 333, 'rounded');
  assert.equal(bytesPerTask({ batch: 30000, tasks: 10, preamble: 1600 }), bytesPerTask({ batch: 45000, tasks: 15, preamble: 1600 }), 'a bigger batch of the same tasks costs the same per task');
  assert.equal(bytesPerTask({ batch: 0, tasks: 0, preamble: 1600 }), null, 'no tasks, no value (never a zero)');
});
