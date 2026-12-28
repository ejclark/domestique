/** The script the laptop's server adds (tools/local/page.js), on a stand-in page: when a new version may come in. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let n = 0;
/** @param {{practice?: boolean, paths?: string[], status?: number, screen?: string, pushes?: number}} o @returns {Promise<{el: object, loads: () => number, looks: () => number}>} */
async function page({ practice = false, paths = ['src/strength/buddy.js'], status = 200, screen = 'rest', pushes = 1 }) {
  const part = (more = {}) => ({ hidden: false, dataset: {}, style: {}, setAttribute() {}, append() {}, remove() {}, ...more });
  const el = { pick: part({ hidden: true }), live: part({ dataset: { screen } }), 'demo-tag': part({ hidden: true }), 'buddy-bar': part({ hidden: true }), 'buddy-mic': part(), 'open-lift': part({ hidden: true }) };
  let loads = 0;
  let looks = 0;
  let asked = 0;
  const put = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  put('document', {
    documentElement: part({ dataset: { ready: 'strength' } }), body: part(), head: part(), createElement: () => part(), getElementById: (id) => el[id] ?? null,
    querySelector: (q) => (q.includes('local-mark') ? { content: 'm', dataset: { version: '0' } } : q.includes('local-practice') && practice ? {} : null),
    querySelectorAll: () => { looks += 1; return []; },
  });
  put('addEventListener', () => {});
  put('sessionStorage', { getItem: () => null, setItem() {}, removeItem() {} });
  put('location', { origin: 'http://localhost:8765', reload: () => { loads += 1; } });
  put('fetch', async () => { asked += 1; const version = asked; return asked <= pushes ? { status, json: async () => ({ version, changed: paths }) } : new Promise(() => {}); });
  const error = console.error;
  console.error = () => {}; // no saved.js at a server's address here
  await import(`../../tools/local/page.js?${n += 1}`);
  await wait(300);
  console.error = error;
  return { el, loads: () => loads, looks: () => looks };
}

test('Q: A new version is ready while I rest in a real workout. Does it swap in under me?', async () => {
  const p = await page({ paths: ['src/strength/buddy.js', 'strength-wide.css'] });
  assert.deepEqual([p.loads(), p.looks()], [0, 0], 'the workout ends on the version it began with');
  p.el.pick.hidden = false;
  await wait(300);
  assert.equal(p.loads(), 1, 'back on the start screen it comes in by itself');
});

test('Q: I step back to the first screen with the workout still on. Does the new version take that for the end?', async () => {
  const p = await page({ paths: ['src/strength/buddy.js', 'strength-wide.css'] });
  Object.assign(p.el.pick, { hidden: false, dataset: { going: 'true' } });
  await wait(300);
  assert.deepEqual([p.loads(), p.looks()], [0, 0]);
  p.el.pick.dataset.going = 'false';
  await wait(300);
  assert.equal(p.loads(), 1);
});

test('Q: And if only its looks changed?', async () => {
  const p = await page({ paths: ['strength-wide.css'] });
  assert.deepEqual([p.loads(), p.looks()], [0, 1], 'at a rest, with nothing loaded again (what happens then, and the way back: tools/e2e/laptop.mjs)');
  const set = await page({ paths: ['strength-wide.css'], screen: 'set' });
  assert.deepEqual([set.loads(), set.looks()], [0, 0], 'never during a set');
  set.el.live.dataset.screen = 'rest';
  await wait(300);
  assert.deepEqual([set.loads(), set.looks()], [0, 1]);
});

test('Q: Forty new looks come while I do one set. Do they pile up on my rest?', async () => {
  const p = await page({ paths: ['strength-wide.css'], screen: 'set', pushes: 40 });
  assert.equal(p.looks(), 0);
  p.el.live.dataset.screen = 'rest';
  await wait(300);
  assert.equal(p.looks(), 1, 'one look, the newest');
});

test('Q: And looks on the start screen, or in a practice run?', async () => {
  const p = await page({ practice: true, paths: ['strength-wide.css'] });
  assert.deepEqual([p.loads(), p.looks()], [0, 1], 'practice: new looks at once');
});
