/**
 * "Am I on the newest version?" (ADR 0051). Dec 22: Eric's phone showed the old Dial nine minutes after the new one went
 * live, and the button that should have said so never came up. The page watches for a newer version without ever
 * interrupting a ride or a lift; tools/e2e/update.mts walks the same thing in a browser.
 */
import { goesOn } from '../../src/form.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setupUpdateNote, updateStep, buildLine, pageBuild, RETRY_MS, BACK_MS, NEWS_MS } from '../../src/update-note.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

/** A page built from `aaaaaaa` and the site it asks, both in the test's hands. */
async function phone({ live = 'aaaaaaa', stamp = 'aaaaaaa', active = false, held = false, down = false, pause = false }: { live?: string; stamp?: string; active?: boolean; held?: boolean; down?: boolean; pause?: boolean } = {}) {
  const s = { live, active, held, down, paused: false, whole: true, offers: 0, ready: false, canLeave: true, taken: [], can: true, carries: 1, now: 0, reloads: 0, asked: 0, timers: [], kept: {} };
  const on: Loose = {};
  const el = (extra) => ({ hidden: true, addEventListener: (k, f) => { on[`btn-${k}`] = f; }, ...extra });
  const btn = el({ textContent: 'plain', replaceChildren(...w) { btn.textContent = w.map((x) => x.textContent ?? x).join(''); } });
  const line: Loose = {};
  const link = { getAttribute: () => `theme.css?v=${stamp}` };
  const doc: Document & { hidden: boolean } = madeUp({
    hidden: false,
    getElementById: () => btn,
    querySelector: (q) => (q.startsWith('link') ? (stamp ? link : null) : null),
    querySelectorAll: () => [line],
    addEventListener: (k, f) => { on[k] = f; },
    createElement: () => ({ textContent: '' }),
  });
  const real = globalThis.setInterval;
  globalThis.setInterval = ((f) => { on.tick = f; return 0; }) as typeof setInterval;
  const u = setupUpdateNote({
    isActive: () => s.active,
    isHeld: () => s.held,
    pause: pause ? { isPaused: () => s.paused, canLeave: () => s.canLeave, onReady: (on) => { s.ready = on; }, whole: async () => s.whole, goesOn: (told) => goesOn(told, 1), words: () => ['New', 'tap'], onOffer: () => { s.offers += 1; }, onTake: (by) => { s.taken.push(by); return s.can; } } : null,
    fetchImpl: madeUp(async () => {
      s.asked += 1;
      if (s.down) throw new Error('no signal');
      return { ok: true, json: async () => ({ version: `${s.live} 2026-12-22T16:22Z`, carries: s.carries }) };
    }),
    doc,
    win: { addEventListener: (k, f) => { on[k] = f; } },
    storage: { getItem: (k) => s.kept[k] ?? null, setItem: (k, v) => { s.kept[k] = v; } },
    reload: () => { s.reloads += 1; },
    later: ((f, ms) => s.timers.push({ f, ms })) as typeof setTimeout,
    clock: () => s.now,
  });
  globalThis.setInterval = real;
  await u.opened;
  return { s, doc, btn, line, look: u.look, take: u.take, tell: u.tell, on, back: () => on.visibilitychange(), touch: () => on.pointerdown(), tick: () => on.tick() };
}

test('coming back to the app picks up a newer version by itself', async () => {
  const p = await phone();
  p.s.live = 'bbbbbbb';
  p.s.now = 3600000;
  await p.back();
  assert.equal(p.s.reloads, 1);
});

test('opening the app on an old page picks up the newer version, once: a site still handing out the old page is not reloaded for ever', async () => {
  const p = await phone({ live: 'bbbbbbb' });
  assert.equal(p.s.reloads, 1);
  await p.back();
  assert.equal(p.s.reloads, 1);
  assert.equal(p.btn.hidden, false); // it says so instead
});

test('a ride or a lift is never interrupted, and the newer version is offered the moment it ends', async () => {
  const p = await phone();
  p.s.live = 'bbbbbbb';
  p.s.active = true;
  await p.back();
  await p.tick();
  assert.equal(p.btn.hidden, true);
  p.s.now = 600000;
  p.s.active = false;
  await p.look(); // stopRide and the lift's end call this
  assert.equal(p.btn.hidden, false);
  assert.equal(p.s.reloads, 0);
});

test('a ride started while the page was asking is not interrupted either', async () => {
  const p = await phone();
  p.s.live = 'bbbbbbb';
  const asking = p.back();
  p.s.active = true;
  await asking;
  assert.equal(p.s.reloads, 0);
  assert.equal(p.btn.hidden, true);
});

test('nothing that would be lost is reloaded: it is offered, and taken on a tap', async () => {
  const p = await phone({ held: true });
  p.s.live = 'bbbbbbb';
  await p.back();
  assert.equal(p.s.reloads, 0);
  assert.equal(p.btn.hidden, false);
  p.on['btn-click']();
  assert.equal(p.s.reloads, 1);
});

test('the page never changes under a finger, nor once the rider has been reading for a while', async () => {
  for (const meanwhile of [(p) => p.touch(), (p) => { p.s.now += BACK_MS; }]) {
    const p = await phone();
    p.s.live = 'bbbbbbb';
    const asking = p.back();
    meanwhile(p);
    await asking;
    assert.equal(p.s.reloads, 0);
    assert.equal(p.btn.hidden, false);
  }
});

test('a phone waking with no signal asks again within seconds, not minutes', async () => {
  const p = await phone();
  p.s.live = 'bbbbbbb';
  p.s.down = true;
  await p.back();
  assert.equal(p.s.reloads, 0);
  assert.equal(p.s.timers[0].ms, 3000);
  p.s.down = false;
  p.s.now += 3000;
  await p.s.timers[0].f();
  assert.equal(p.s.reloads, 1);
});

test('no signal at all: it stops asking after a few tries and leaves it to the regular look', async () => {
  const p = await phone();
  p.s.down = true;
  await p.back();
  for (let i = 0; i < p.s.timers.length; i++) await p.s.timers[i].f();
  assert.deepEqual(p.s.timers.map((t) => t.ms), RETRY_MS);
});

test('a page out of sight asks nothing', async () => {
  const p = await phone();
  const { asked } = p.s;
  p.doc.hidden = true;
  await p.back();
  await p.tick();
  assert.equal(p.s.asked, asked);
});

test('what a page is running is read from the page, not from the site', () => {
  const page = (href): Document => madeUp({ querySelector: () => (href ? { getAttribute: () => href } : null) });
  assert.equal(pageBuild(page('theme.css?v=b763aa4')), 'b763aa4');
  assert.equal(pageBuild(page(null)), 'dev');
});

test('what to do about the version now live', () => {
  const s = { running: 'aaaaaaa', live: 'bbbbbbb', active: false, back: true, held: false, tried: null };
  assert.equal(updateStep(s), 'reload');
  for (const no of [{ active: true }, { live: 'aaaaaaa' }, { live: null }, { running: 'dev' }]) assert.equal(updateStep({ ...s, ...no }), 'nothing');
  for (const wait of [{ back: false }, { held: true }, { tried: 'bbbbbbb' }]) assert.equal(updateStep({ ...s, ...wait }), 'offer');
  assert.equal(updateStep({ ...s, tried: 'aaaaaaa' }), 'reload');
});

test('a screenshot tells which build a phone runs, and never dates an old page as the new one', async () => {
  const at = { locale: 'en-US', timeZone: 'America/Chicago' };
  assert.equal(buildLine('b763aa4', 'b763aa4 2026-12-22T16:22Z', at).replace(/\u202f/g, ' '), 'Build b763aa4 \u00b7 Dec 22, 10:22 AM');
  assert.equal(buildLine('b763aa4', 'c000000 2026-12-23T16:22Z', at), 'Build b763aa4');
  assert.equal(buildLine('dev', null, at), 'Build dev');
  const p = await phone({ held: true, live: 'bbbbbbb' });
  assert.equal(p.line.textContent, 'Build aaaaaaa');
});

test('every app’s page watches for a newer version and says which one it runs', () => {
  for (const [page, main] of [['ride.html', 'src/app.ts'], ['strength.html', 'src/strength/main.ts'], ['today.html', 'src/today/main.ts'], ['dinner.html', 'src/dinner/main.ts'], ['index.html', 'src/apps/main.ts']]) {
    assert.match(read(page), /data-build/, page);
    assert.match(read(page), /href="update\.css"/, page);
    assert.match(read(main), /setupUpdateNote\(/, main);
  }
});

/** A ride on, a newer version out. */
async function midRide(o = {}, site = {}) {
  const p = await phone({ active: true, pause: true, ...o });
  Object.assign(p.s, { live: 'bbbbbbb' }, site);
  await p.look();
  return p;
}

test('Paused, a newer version is offered; riding, never, and Resume puts it away', async () => {
  const p = await midRide();
  assert.equal(p.btn.hidden, true);
  assert.equal(p.take('voice'), false, 'nor can a word take it');
  p.s.paused = true;
  await p.look();
  assert.equal(p.btn.hidden, false);
  assert.equal(p.btn.textContent, 'New tap');
  await p.look();
  assert.equal(p.s.offers, 1, 'said once');
  p.s.paused = false;
  await p.look();
  assert.equal(p.btn.hidden, true);
  assert.equal(p.btn.textContent, 'plain');
  assert.deepEqual([p.s.reloads, p.s.taken], [0, []]);
});

test('Riding, a newer version is marked, and changes nothing else', async () => {
  const p = await midRide();
  await p.look();
  await p.look();
  assert.deepEqual([p.s.ready, p.btn.hidden, p.s.offers, p.s.reloads], [true, true, 0, 0]);
  p.s.paused = true;
  await p.look();
  assert.deepEqual([p.btn.hidden, p.s.offers], [false, 1], 'and the pause offers it');
  p.s.paused = false;
  await p.look();
  assert.equal(p.s.ready, true, 'riding on: still marked');
  p.s.live = 'aaaaaaa';
  await p.look();
  assert.equal(p.s.ready, false, 'taken back: the mark goes');
});

test('Riding, nothing is said of a version that can\u2019t be taken at the next pause', async () => {
  for (const no of [{ whole: false }, { carries: 2 }, { canLeave: false }]) {
    const p = await midRide({}, no);
    assert.equal(p.s.ready, false, JSON.stringify(no));
  }
});

test('A lift, or a ride that can\u2019t be come back to, is offered nothing even when paused; nor is a version that is not all there', async () => {
  const lift = await midRide({ pause: false });
  lift.s.paused = true;
  await lift.look();
  assert.equal(lift.btn.hidden, true);
  const p = await midRide({}, { whole: false });
  p.s.paused = true;
  await p.look();
  assert.equal(p.btn.hidden, true);
  p.s.whole = true;
  await p.look();
  assert.equal(p.btn.hidden, false);
});

test('a version that can\u2019t carry this ride isn\u2019t offered over a pause; it is once the ride has ended', async () => {
  const p = await midRide({}, { carries: 2 });
  p.s.paused = true;
  await p.look();
  assert.equal(p.btn.hidden, true);
  assert.equal(p.take('voice'), false);
  Object.assign(p.s, { paused: false, active: false });
  p.touch();
  await p.look();
  assert.equal(p.btn.hidden, false);
});

test('A tap and a word at once take it once', async () => {
  const p = await midRide();
  p.s.paused = true;
  await p.look();
  assert.equal(p.take('voice'), true);
  p.on['btn-click']();
  assert.equal(p.take('voice'), false);
  assert.deepEqual(p.s.taken, ['voice']);
  assert.match(p.btn.textContent, /^Updating/);
});

test('When the ride can\u2019t be put away safely it says so, stays, and can be tried again', async () => {
  const p = await midRide();
  Object.assign(p.s, { paused: true, can: false });
  await p.look();
  p.on['btn-click']();
  p.tell(['No room', 'x']);
  assert.match(p.btn.textContent, /^No room/);
  p.on['btn-click'](); // read
  assert.equal(p.btn.textContent, 'New tap');
  p.s.can = true;
  p.on['btn-click']();
  assert.deepEqual(p.s.taken, ['tap', 'tap']);
});

test('Back again, the news stands for a moment; one still newer waits for it', async () => {
  const p = await phone({ active: true, pause: true });
  p.s.paused = true;
  p.tell(['Updated', 'x']);
  assert.equal(p.btn.hidden, false);
  p.s.live = 'ccccccc';
  await p.look();
  assert.match(p.btn.textContent, /^Updated/);
  p.s.now += NEWS_MS;
  await p.look();
  assert.equal(p.btn.textContent, 'New tap');
  assert.equal(p.s.offers, 1);
});
