/**
 * "I said the clock is too small, it was fixed while I rode. Can I have it now, without losing this ride?" (ADR 0061)
 * The rider's questions over a pause, piece by piece; tools/e2e/swap.mts rides the whole thing in a browser.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrive, backSaid, BACK_WITHIN_MS, leave, onPhone, READY_SAID, readyShown, stayHere, SWAP_KEY, wantsUpdate, wholeVersion } from '../../src/swap.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { Laps } from '../../src/laps.ts';
import { DemoRide } from '../../src/demo.ts';
import { CHECKS } from '../../src/ride-checks.ts';
import { RideLog } from '../../src/ride-log.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const was = { from: 'aaaaaaa', now: 1000, hushed: true, mic: false };

test('Do I come back as I left, hushed and with the mic off? Yes, once', () => {
  const s = memoryStorage();
  assert.equal(leave(s, was), true);
  assert.deepEqual(arrive(s, 5000), { from: 'aaaaaaa', at: 1000, hushed: true, mic: false, talk: null, practice: null });
  assert.equal(arrive(s, 5000), null, 'if coming back fails, the next opening shows Resume and does not try again');
});

test('A note left long ago, half written or from a version that wrote something else starts nothing', () => {
  const s = memoryStorage();
  leave(s, was);
  assert.equal(arrive(s, 1000 + BACK_WITHIN_MS), null);
  for (const odd of ['{"from":', '7', '{"from":3,"at":1000}', '{"from":"aaaaaaa","at":1000,"practice":{"data":{}}}', '{"from":"aaaaaaa"}']) {
    s.setItem(SWAP_KEY, odd);
    assert.equal(arrive(s, 1001), null, odd);
    assert.equal(s.getItem(SWAP_KEY), null);
  }
});

test('A phone with no room keeps the page as it is', () => {
  const full = { setItem() { throw new Error('QuotaExceededError'); }, getItem: () => null };
  assert.equal(leave(full, was), false);
});

/** A site of a few files. */
const site = (files: Record<string, string>, asked = []) => async (url) => {
  const { pathname, search } = new URL(url);
  asked.push(pathname + search);
  const text = files[pathname];
  return { ok: text !== undefined, status: text === undefined ? 404 : 200, text: async () => text };
};
const GOOD = {
  '/d/ride.html': '<link rel="stylesheet" href="theme.css?v=bbbbbbb"><script type="module" src="src/app.js?v=bbbbbbb"></script><a href="https://x.test/a.js">',
  '/d/theme.css': 'a{}', '/d/src/app.js': "import { b } from './b.js?v=bbbbbbb';\nconst c = await import('./deep/c.js');", '/d/src/b.js': "export * from './app.js?v=bbbbbbb'; // a circle", '/d/src/deep/c.js': "import '../b.js?v=bbbbbbb';",
};
const base = 'https://x.test/d/';

test('It is offered only when every file of it is there', async () => {
  const asked = [];
  assert.equal(await wholeVersion('bbbbbbb', { fetchImpl: madeUp(site(GOOD, asked)), base }), true);
  assert.deepEqual([...asked].sort(), ['/d/ride.html', '/d/ride.html?whole=bbbbbbb', '/d/src/app.js?v=bbbbbbb', '/d/src/b.js?v=bbbbbbb', '/d/src/deep/c.js', '/d/theme.css?v=bbbbbbb'].sort());
  assert.equal(asked.at(-1), '/d/ride.html', 'the page itself last, or no signal halfway would leave a new page with old files');
  for (const gone of ['/d/theme.css', '/d/src/deep/c.js', '/d/ride.html']) assert.equal(await wholeVersion('bbbbbbb', { fetchImpl: madeUp(site({ ...GOOD, [gone]: undefined })), base }), false, gone);
  assert.equal(await wholeVersion('ccccccc', { fetchImpl: madeUp(site(GOOD)), base }), false, 'version.json is ahead of the page');
  assert.equal(await wholeVersion('bbbbbbb', { fetchImpl: async () => { throw new TypeError('no signal'); }, base }), false);
});

test('With every file on the phone, no signal at the tap changes nothing; one that never gets stored holds nothing up for ever', async () => {
  const have = new Set(['a']);
  let waits = 0;
  await onPhone(['a', 'b'], { controlled: true, store: { match: async (u) => have.has(u) }, wait: async () => { waits += 1; if (waits === 3) have.add('b'); } });
  assert.equal(waits, 3);
  await onPhone(['z'], { controlled: true, store: { match: async () => undefined }, wait: async () => { waits += 1; } });
  assert.equal(waits, 23);
  await onPhone(['z'], { controlled: false, store: null });
});

test('Which words take it? The whole line, not a sentence with "update" in it', () => {
  for (const yes of ['update', 'Update.', 'coach, update now', 'okay update it please', 'update the app', 'get the update', 'put the new version in']) assert.ok(wantsUpdate(yes), yes);
  for (const no of ['no update on that', 'give me an update', 'do it', 'okay do it', 'take it', 'put it in', 'any updates from the team', 'say update or tap it', 'yes', 'put it in a lower gear', '', 'update me on my power']) assert.ok(!wantsUpdate(no), no);
  assert.ok(!wantsUpdate(READY_SAID));
});

test('What does it say? Where I stand, what to tap, and then Resume', () => {
  assert.equal(backSaid({ changed: true, place: 'Interval 2 of 3, 3 minutes left, 190 to 210 watts.', sensors: 'Tap power pedals at the top of the screen to connect.' }), 'Updated, and still paused. Interval 2 of 3, 3 minutes left, 190 to 210 watts. Tap power pedals at the top of the screen to connect. Then tap Resume.');
  assert.equal(backSaid({ changed: true, place: '', sensors: '' }), 'Updated, and still paused. Tap Resume.');
  assert.match(backSaid({ changed: false, place: '', sensors: '' }), /did not load.*Nothing was lost\. Tap Resume\.$/);
  assert.match(readyShown(true)[1], /say “update”/);
  assert.doesNotMatch(readyShown(false)[1], /say/, 'with the mic off, a word would do nothing');
});

test('My laps are the same laps, and the one I am in goes on', () => {
  const a = new Laps({ every: 0, unit: 'min' });
  for (let i = 0; i < 90; i++) a.add({ watts: 200, hr: 150 });
  a.mark();
  for (let i = 0; i < 30; i++) a.add({ watts: 100, hr: 120 });
  const b = new Laps({ every: 0, unit: 'min' });
  b.back(JSON.parse(JSON.stringify(a.keep())));
  assert.deepEqual(b.all(), a.all());
  b.unmark();
  assert.equal(b.current().ms, 120000, 'and an undo still joins them');
  for (const odd of [null, undefined, {}, { done: [1], raw: [], cur: { ms: 1 } }, { done: [], raw: [] }]) {
    const c = new Laps();
    c.back(odd);
    assert.deepEqual(c.all(), []);
  }
});

test('A practice ride goes on with the same made-up legs', () => {
  const a = new DemoRide();
  for (let i = 0; i < 100; i++) a.next();
  const b = new DemoRide().goOn(JSON.parse(JSON.stringify(a.place())));
  assert.deepEqual(b.next(), a.next());
});

test('The ride asks how it went, and the page that failed says the ride is kept', () => {
  const e = CHECKS.find((c) => c.id === 'swap');
  assert.equal(e.used('update-taken', { by: 'voice' }), 'voice');
  assert.ok(!e.used('update-offered', {}));
  assert.match(read('ride.html'), /id="boot-failed"[^>]*>[^<]*A ride you were on is kept/);
});

test('Resume before the new page came: it is called off, and a second tap can take it again', () => {
  const session = memoryStorage();
  const calls = [];
  assert.equal(leave(session, { from: 'aaaaaaa', now: 0 }), true);
  stayHere(session, { stop: () => calls.push('stop') });
  assert.deepEqual(calls, ['stop']);
  assert.equal(arrive(session, 1000), null, 'and a page loaded later is only a page');
});

test('A ride nobody rode with sensors is still a ride to come back to; one dropped or done is not', () => {
  const kept = memoryStorage();
  const put = (o) => kept.setItem('ride-coach:current-log', JSON.stringify({ startedAt: '2026-12-22T19:00:00Z', open: true, samples: [], ...o }));
  assert.equal(RideLog.underWay(kept), null);
  put({ samples: [{ t: 1, watts: null, hr: null }] });
  assert.equal(RideLog.underWay(kept).samples.length, 1);
  put({ dropped: true });
  assert.equal(RideLog.underWay(kept), null);
  put({ open: false });
  assert.equal(RideLog.underWay(kept), null);
});
