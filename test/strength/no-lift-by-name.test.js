// One screen shows every lift, so a question asked of it once holds for all of them, however many there are: for as long as the shared code doesn't know a lift by its name (ADR 0132).
// The numbers below are how many lifts each file still names. They only go down: a lift that needs something of its own gets a field in src/strength/library.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { named, shared } from '../../tools/strength/by-name.mjs';

const STILL = { 'batch.js': 7, 'bench-set.js': 2, 'buddy-commands.js': 3, 'count.js': 2, 'demo.js': 2, 'frame.js': 5, 'gear-draw.js': 2, 'heard.js': 9, 'hurt.js': 20, 'ink-stance.js': 5, 'kick-up.js': 3, 'lift-tile.js': 8, 'limits.js': 2, 'out-of-sight.js': 17, 'part-film.js': 21, 'position.js': 2, 'put-down.js': 4, 'render.js': 1, 'set-cues.js': 3, 'split-front.js': 6, 'to-whom.js': 1, 'usual-ui.js': 1 };

test('no shared code of the lifting page names a lift it did not name before', () => {
  const now = shared();
  const more = Object.entries(now).filter(([f, l]) => l.length > (STILL[f] ?? 0)).map(([f, l]) => `src/strength/${f} names ${l.length} lifts (${l.join(', ')}), ${STILL[f] ?? 0} allowed: what a lift needs differently is a field of its row in src/strength/library.js`);
  assert.deepEqual(more, []);
  const less = Object.keys(STILL).filter((f) => (now[f]?.length ?? 0) < STILL[f]).map((f) => `${f}: ${now[f]?.length ?? 0}`);
  assert.deepEqual(less, [], 'fewer than before, good: write the new numbers into STILL, so they stay down');
});

test('it finds a lift by name in code, and not in a comment, a muscle or a table row', () => {
  const ids = ['db-bench', 'row', 'triceps', 'rdl'];
  assert.deepEqual(named("if (ex === 'db-bench') down();", ids), [['db-bench', 1]]);
  assert.deepEqual(named('const EXTRA = { rdl: 3 };', ids), [['rdl', 1]]);
  assert.deepEqual(named("/* 'db-bench' */ const lit = ['triceps']; // 'rdl'\nput({ row: 2 });", ids), []);
});
