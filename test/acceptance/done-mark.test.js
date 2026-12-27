/** W-strength: "done" looks the same everywhere and is ours. One shape in theme.css, drawn by done-mark.css; no page writes a check of its own for it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { icon } from '../../src/today/draw.js';
import { doneWord } from '../../src/done-mark.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';
import { summarize } from '../../src/strength/summary.js';
import { summaryView } from '../../src/strength/render.js';
import { weekScreen } from '../../src/strength/week-view.js';

const root = new URL('../../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
const sheets = readdirSync(root).filter((f) => f.endsWith('.css'));

test('Q: "The brand is settled. How do I change every done mark at once?" Its two shapes live in theme.css and nowhere else, and take the page’s own green', () => {
  for (const name of ['--done-word', '--done-mark']) {
    assert.deepEqual(sheets.filter((f) => read(f).includes(`${name}:`)), ['theme.css'], name);
    assert.match(read('done-mark.css'), new RegExp(`mask: var\\(${name}\\)`));
  }
  assert.match(read('done-mark.css'), /background: var\(--done-ink, var\(--ok\)\)/);
});

test('Q: "Which lifts did I do?" Finished says so the same way on every page that has it, and a stock check is left only where it means something else', () => {
  for (const page of ['strength.html', 'today.html']) assert.match(read(page), /href="done-mark\.css"/, page);
  for (const f of ['lift-recap.css', 'lift-frame.css', 'lift-start.css', 'lift-rest.css']) assert.doesNotMatch(read(f), /content: ["'] ?✓/, f);
  for (const f of ['main.js', 'week-ui.js', 'week-view.js']) assert.doesNotMatch(read(`src/strength/${f}`), /✓/, f);
  assert.match(icon('tick'), /class="done-tick" role="img" aria-label="Done"/);
  assert.doesNotMatch(icon('bike'), /done-tick/);
  const w = weekScreen({ week: [{ id: 'f3a', name: 'Day A', done: true, on: false }, { id: 'f3b', name: 'Day B', on: true, today: true }], cells: [], sessions: [{ dayId: 'f3a', at: Date.UTC(2026, 11, 28) }], now: Date.UTC(2026, 11, 29), planned: null, swapIn: 1, extras: [], workoutOf: () => ({ items: [{ ex: 'row' }] }), minutesOf: () => 30 });
  assert.deepEqual(w.columns.map((c) => c.state), ['done', 'next up']);
});

test('Q: "Did I do all of it?" DONE is painted once, for a whole workout; ended early, or with a lift skipped, there is no big word. A lift has only the check', () => {
  const day = resolveDay('f3a', { kit }), sets = (items, n) => items.flatMap((it) => Array.from({ length: n ?? it.sets }, (_, k) => ({ kind: 'work', ex: it.ex, set: k + 1, reps: it.reps, weight: it.weight, rir: 2 })));
  const over = (log, setsPlanned = log.length) => summaryView(summarize(day, log, kit, { startedAt: 0, endedAt: 18 * 60000, setsPlanned }), { dayId: 'f3a' });
  assert.deepEqual([over(sets(day.items)), over(sets(day.items.slice(0, 2), 2)), over(sets(day.items.slice(0, 2)), 22), over([], 22)].map((v) => [v.whole, v.title]),
    [[true, 'Day A done'], [false, 'Done for today'], [false, 'Day A, ended early'], [false, 'Day A, not started']]);
  assert.doesNotMatch(read('src/strength/lift-tile.js'), /done-word/); assert.match(read('src/strength/lift-tile.js'), /done-pic/);
  assert.equal(typeof doneWord, 'function'); assert.match(read('src/done-mark.js'), /textContent: 'done'/, 'it is text, so it is read out');
});
