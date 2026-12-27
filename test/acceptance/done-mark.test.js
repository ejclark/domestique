/** W-strength: "done" looks the same everywhere and is ours. One shape in theme.css, drawn by done-mark.css; no page writes a check of its own for it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { icon } from '../../src/today/draw.js';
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
