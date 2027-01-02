/** Q: I'm in the middle of a set and want to see the technique again. Can I, without losing my place in it? (src/strength/peek.ts, peek-ui.ts) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { peekAt, PEEK, PEEK_SEC } from '../../src/strength/peek.ts';
import { wirePeek } from '../../src/strength/peek-ui.ts';
import { canSay } from '../../src/strength/hands-free.ts';
import { parseHeard } from '../../src/strength/heard.ts';
import { madeUp } from '../../tools/types/made-up.mts';

test('it begins with the weights in his hands, not with picking them up, and is over by itself', () => {
  assert.deepEqual([peekAt(0).k, peekAt(PEEK.ready).k, peekAt(0).back], [0, 0, false]);
  assert.equal(peekAt(PEEK.ready + PEEK.out + PEEK.hold / 2).k, 1, 'it holds still where the lift is hardest to get right');
  assert.equal(peekAt(PEEK_SEC).over, true); assert.equal(peekAt(PEEK_SEC - 0.1).over, false); assert.ok(PEEK_SEC < 17, 'shorter than a set');
});
test('no jump anywhere, and slower than a count', () => {
  let was = peekAt(0).k; for (let t = 0; t <= PEEK_SEC; t += 0.02) { const { k } = peekAt(t); assert.ok(Math.abs(k - was) < 0.03, `${t.toFixed(2)} s`); was = k; }
  assert.equal(peekAt(PEEK_SEC).k, 0); assert.ok(PEEK.out + PEEK.hold + PEEK.back > 6);
});
test('it cannot reach the count, the clock or what is saved', () => {
  for (const f of ['peek.ts', 'peek-ui.ts']) for (const [, from] of readFileSync(new URL(`../../src/strength/${f}`, import.meta.url), 'utf8').matchAll(/from '([^']+)'/g)) assert.ok(['./peek.ts', '../lifter3d/maths.ts'].includes(from), `${f} asks ${from}`);
  const main = readFileSync(new URL('../../src/strength/main.ts', import.meta.url), 'utf8'), body = main.slice(main.indexOf('const step = run && !run.demo && liftNow'), main.indexOf('if (PART_OF[what] !== undefined)'));
  assert.match(body, /phase === 'set'[^\n]+\n[^\n]+\n\s+return peek\.open\(/, 'in a set the small picture answers, before anything that stops the set');
});
test('the words for it are heard, and the button says the same ones', () => {
  assert.equal(parseHeard('show me again')?.type, 'show'); assert.equal(parseHeard('show me that again')?.type, 'that');
  assert.ok(canSay({ phase: 'set', counting: true }).includes('show me again'), 'and "options" lists them');
  assert.match(readFileSync(new URL('../../src/strength/main.ts', import.meta.url), 'utf8'), /HOW_AGAIN = 'Show me again'/);
});

/** The page, as little of it as the small picture needs. */
function page() {
  const el = (tag) => { const on: Loose = {}; return { tag, on, dataset: {} as Record<string, string>, kids: [], append(...k) { this.kids.push(...k); }, setAttribute(k, v) { this[k] = v; }, addEventListener: (t, f) => { on[t] = f; }, getBoundingClientRect: () => ({ width: 200, height: 168 }) }; };
  const was = globalThis.document; globalThis.document = madeUp({ createElement: el });
  const live = el('section'), turned = []; let shown = null;
  const peek = wirePeek({ live, show: (o) => { shown = o; }, turn: (n) => { turned.push(n); return true; } }); globalThis.document = was;
  return { live, turned, peek, box: live.kids[0], shown: () => shown };
}
test('it comes, plays, and goes; asked for again it starts over; a tap sends it away', () => {
  const g = page(); assert.equal(g.box.hidden, true);
  g.peek.open('split-squat', 'set3'); assert.deepEqual([g.box.hidden, g.live.dataset.peek], [false, 'true']);
  for (let i = 0; i < 20; i++) g.shown().ask(100); assert.ok(g.shown().ask(0).k > 0.1);
  g.peek.open('split-squat', 'set3'); assert.equal(g.shown().ask(0).k, 0, 'from its first moment');
  const mine = g.shown(); let n = 0; while (mine.ask(100) && n < 1000) n += 1; assert.ok(Math.abs(n / 10 - PEEK_SEC) < 0.3); assert.deepEqual([g.box.hidden, g.shown()], [true, null]);
  g.peek.open('split-squat', 'set3'); g.box.on.click(); assert.equal(g.box.hidden, true);
});
test('a camera word turns the small picture while it is there, and "back" puts it right, then away', () => {
  const g = page(); assert.equal(g.peek.look('front'), false, 'not there: the word is for the big one');
  g.peek.open('split-squat', 'set3'); assert.equal(g.peek.up(), true); g.shown().tell({ say: 'knee under hip' }); assert.equal(g.box.kids[1].textContent, 'knee under hip');
  assert.equal(g.peek.look('front'), true); assert.equal(g.box.kids[1].textContent, '', 'the words were true from the side'); assert.equal(g.peek.look('back'), true); assert.deepEqual(g.turned, ['front', 'home']); assert.equal(g.box.hidden, false);
  assert.equal(g.peek.look('back'), true); assert.deepEqual([g.box.hidden, g.peek.up()], [true, false]);
});
test('a bare "back" while it is there sends it away and asks nothing: the set stays as it is', () => {
  const main = readFileSync(new URL('../../src/strength/main.ts', import.meta.url), 'utf8');
  assert.match(main, /turned: \(\) => peek\.up\(\) \|\| Boolean\(viewNow\(\)\)/, 'the coach reads "back" as the picture\'s, before the set\'s (room.ts)');
  assert.match(main, /function lookFrom\(name\) \{\n  if \(peek\.look\(name\)\) return true;/);
});
test('the set is over: so is the small picture', () => {
  const g = page(); g.peek.open('split-squat', 'set3'); assert.equal(g.peek.keep('set3'), true); assert.equal(g.peek.keep('rest3'), false); assert.equal(g.box.hidden, true);
});
