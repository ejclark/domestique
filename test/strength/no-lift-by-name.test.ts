// One screen shows every lift, so a question asked of it once holds for all of them, however many there are: for as long as the shared code doesn't know a lift by its name (ADR 0132).
// The numbers below are how many lifts each file still names. They only go down: a lift that needs something of its own gets a field in src/strength/library.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { named, shared } from '../../tools/strength/by-name.mts';

const STILL = { 'bench-set.ts': 2, 'buddy-commands.ts': 3, 'count.ts': 2, 'demo.ts': 2, 'frame.ts': 5, 'gear-draw.ts': 2, 'heard.ts': 9, 'hurt.ts': 20, 'ink-stance.ts': 5, 'kick-up.ts': 3, 'lift-tile.ts': 8, 'limits.ts': 2, 'out-of-sight.ts': 17, 'part-film.ts': 21, 'position.ts': 2, 'put-down.ts': 4, 'render.ts': 1, 'set-cues.ts': 3, 'split-front.ts': 6, 'to-whom.ts': 1, 'usual-ui.ts': 1 };

test('no shared code of the lifting page names a lift it did not name before', () => {
  const now = shared();
  const more = Object.entries(now).filter(([f, l]) => l.length > (STILL[f] ?? 0)).map(([f, l]) => `src/strength/${f} names ${l.length} lifts (${l.join(', ')}), ${STILL[f] ?? 0} allowed: what a lift needs differently is a field of its row in src/strength/library.ts`);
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
