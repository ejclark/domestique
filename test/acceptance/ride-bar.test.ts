/**
 * The ride bar (Eric, Dec 21: Pause and Stop joined, easy to hit). The rider's questions, with a sweaty thumb, a slip,
 * a second finger, a keyboard or a screen reader: "did it pause?", "did I just end my ride?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pauseButton, startStopButton, PAUSE_HELD_MS } from '../../src/ride-bar.ts';
import { ASK_MS, HOLD_MS } from '../../src/kit/hold/end.ts';
import { SLIP_PX } from '../../src/kit/hold/press.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** Time goes by a little at a time, as it does: one big jump is a page that was busy (stop-hold.test.ts). */
const wait = (t, ms) => { for (let left = ms; left > 0; left -= 50) t.mock.timers.tick(Math.min(left, 50)); };
const BOX = { left: 100, right: 290, top: 700, bottom: 776 };

/** A button that takes events like the page's own: at the middle of its box, from a finger, unless said otherwise. */
const fakeBtn = () => {
  const on: Loose = {};
  return { dataset: {} as Record<string, string>, addEventListener(ev, fn) { (on[ev] ??= []).push(fn); }, setPointerCapture() {}, getBoundingClientRect: () => BOX,
    fire(ev, e = {}) {
      const event = { pointerId: 1, pointerType: 'touch', clientX: 195, clientY: 738, prevented: false, preventDefault() { this.prevented = true; }, ...e };
      for (const fn of on[ev] ?? []) fn(event);
      return event;
    } };
};
/** A finger's whole press: down, held, up, and the click Chrome sends after it. */
const thumb = (t, btn, ms = 80, e = {}) => { btn.fire('pointerdown', e); wait(t, ms); btn.fire('pointerup', e); btn.fire('click', e); };
const key = (t, btn, ms, k = 'Enter') => {
  const clicks = (e) => { if (!e.prevented && 'Enter '.includes(k)) btn.fire('click', { pointerType: '' }); };
  clicks(btn.fire('keydown', { key: k, pointerType: undefined }));
  for (let left = ms; left > 0; left -= 50) { wait(t, 50); clicks(btn.fire('keydown', { key: k, repeat: true, pointerType: undefined })); }
  btn.fire('keyup', { key: k, pointerType: undefined });
};

const bar = (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const s = { riding: true, paused: false, starts: 0, stops: 0, toggles: 0, asks: [] };
  const pause = fakeBtn(); const stop = fakeBtn();
  pauseButton(madeUp(pause), { isRiding: () => s.riding, onToggle: () => { s.paused = !s.paused; s.toggles += 1; } });
  startStopButton(madeUp(stop), { isRiding: () => s.riding, onStart: () => { s.starts += 1; s.riding = true; }, onStop: () => { s.stops += 1; s.riding = false; }, onAsk: (a) => s.asks.push(a) });
  return { s, pause, stop };
};

test('Q1 a tap pauses, and a tap resumes, once each', (t) => {
  const { s, pause } = bar(t);
  thumb(t, pause); assert.equal(s.paused, true);
  wait(t, 100);
  thumb(t, pause); assert.equal(s.paused, false);
  assert.equal(s.toggles, 2);
});

test('Q2 a held Pause pauses while it is still down, and lifting does not resume', (t) => {
  const { s, pause } = bar(t);
  pause.fire('pointerdown'); wait(t, PAUSE_HELD_MS + 10);
  assert.equal(s.paused, true, 'before the finger lifts');
  wait(t, 1500); pause.fire('pointerup'); pause.fire('click');
  assert.equal(s.toggles, 1);
});

test('Q3 a brush on Stop does nothing; held for HOLD_MS it stops once', (t) => {
  const { s, stop } = bar(t);
  thumb(t, stop, 80); thumb(t, stop, HOLD_MS - 50);
  assert.deepEqual([s.stops, s.asks.length], [0, 0]);
  thumb(t, stop, HOLD_MS + 600);
  assert.deepEqual([s.stops, s.starts], [1, 0]);
});

test('Q4 a small roll keeps the press; a slide well off lets go, and a slide onto the other half works neither', (t) => {
  const { s, stop, pause } = bar(t);
  stop.fire('pointerdown'); wait(t, 300); stop.fire('pointermove', { clientX: BOX.left - SLIP_PX + 5 }); wait(t, HOLD_MS);
  assert.equal(s.stops, 1, 'a roll just off the edge still stops');
  s.riding = true;
  const off = { clientX: BOX.left - SLIP_PX - 5 };
  stop.fire('pointerdown'); wait(t, 300); stop.fire('pointermove', off); wait(t, HOLD_MS); stop.fire('pointerup', off); stop.fire('click', off);
  pause.fire('pointerdown'); pause.fire('pointermove', { clientX: BOX.right + SLIP_PX + 5 }); wait(t, HOLD_MS); pause.fire('pointerup'); pause.fire('click');
  assert.deepEqual([s.stops, s.toggles], [1, 0]);
});

test('Q4b the slide lets go past every edge, and at SLIP_PX exactly it still holds', (t) => {
  const { s, stop } = bar(t);
  const edges = [['clientX', BOX.left, -1], ['clientX', BOX.right, 1], ['clientY', BOX.top, -1], ['clientY', BOX.bottom, 1]] as const;
  for (const [axis, edge, way] of edges) {
    for (const [past, stops] of [[0, 1], [1, 0]]) {
      s.riding = true; s.stops = 0;
      stop.fire('pointerdown'); stop.fire('pointermove', { [axis]: edge + way * (SLIP_PX + past) });
      assert.equal(stop.dataset.holding, String(!past));
      wait(t, HOLD_MS); stop.fire('pointerup');
      assert.equal(s.stops, stops, `${axis} ${edge}, ${past} px past the slack`);
    }
  }
});

test('Q4c the thresholds: Stop at HOLD_MS, a held Pause at PAUSE_HELD_MS, not a moment before', (t) => {
  const { s, stop, pause } = bar(t);
  pause.fire('pointerdown'); wait(t, 499); assert.equal(s.toggles, 0); wait(t, 1); assert.equal(s.toggles, 1);
  stop.fire('pointerdown'); wait(t, 899); assert.equal(s.stops, 0); wait(t, 1); assert.equal(s.stops, 1);
  assert.deepEqual([PAUSE_HELD_MS, HOLD_MS, SLIP_PX, ASK_MS], [500, 900, 40, 6000]);
});

test('Q5 a hold Android cancels does nothing, and the next one works', (t) => {
  const { s, stop } = bar(t);
  stop.fire('pointerdown'); wait(t, 500); stop.fire('pointercancel'); wait(t, HOLD_MS);
  assert.equal(s.stops, 0); assert.equal(stop.dataset.holding, 'false');
  thumb(t, stop, HOLD_MS + 10); assert.equal(s.stops, 1);
});

test('Q6 a second finger neither adds to a hold nor leaves one running', (t) => {
  const { s, stop } = bar(t);
  stop.fire('pointerdown'); wait(t, 100);
  stop.fire('pointerdown', { pointerId: 2 }); wait(t, 100);
  stop.fire('pointerup'); wait(t, 100); stop.fire('pointerup', { pointerId: 2 }); stop.fire('click');
  wait(t, HOLD_MS * 2);
  assert.equal(s.stops, 0, 'both fingers lifted early, so the ride goes on');
});

test('Q7 with a keyboard: a key taps Pause, is held for Stop, and a key still down starts no new ride', (t) => {
  for (const k of ['Enter', ' ']) {
    const { s, pause, stop } = bar(t);
    key(t, pause, 60, k); assert.equal(s.paused, true);
    key(t, stop, HOLD_MS + 800, k);
    assert.deepEqual([s.stops, s.starts], [1, 0], `held ${JSON.stringify(k)}`);
    key(t, stop, 0, 'Enter'); assert.equal(s.starts, 1, 'the next press starts');
    t.mock.timers.reset();
  }
});

test('Q7b other keys, a key that lost its button, and a key during a finger\'s hold change nothing', (t) => {
  const { s, pause, stop } = bar(t);
  key(t, pause, 0, 'Tab'); key(t, stop, HOLD_MS + 100, 'a');
  assert.deepEqual([s.toggles, s.stops, s.asks.length], [0, 0, 0]);
  stop.fire('keydown', { key: 'Enter' }); wait(t, 300); stop.fire('blur'); wait(t, HOLD_MS); assert.equal(s.stops, 0, 'focus moved on mid-hold');
  stop.fire('keyup', { key: 'Enter' });
  stop.fire('pointerdown'); wait(t, 500); stop.fire('keydown', { key: 'Enter' }); stop.fire('blur'); wait(t, 200); stop.fire('keyup', { key: 'Shift' });
  wait(t, 200); assert.equal(s.stops, 1, 'the finger kept its own hold');
});

test('Q8 with a screen reader, whose press cannot be held: Pause acts at once, Stop asks once, then stops', (t) => {
  // some readers send only a click; Chrome's sends a press of no length with no pointer type, then the click
  const clickOnly = (b) => b.fire('click', { pointerType: '' });
  const fullPress = (b) => { for (const ev of ['pointerdown', 'pointerup', 'click']) b.fire(ev, { pointerType: '' }); };
  for (const press of [clickOnly, fullPress]) {
    const { s, pause, stop } = bar(t);
    press(pause); assert.equal(s.toggles, 1);
    press(stop); assert.deepEqual([s.stops, s.asks], [0, [true]]);
    wait(t, 1500);
    press(stop); assert.equal(s.stops, 1);
    wait(t, ASK_MS); assert.deepEqual(s.asks, [true], 'nothing more to say once it has stopped');
    t.mock.timers.reset();
  }
});

test('Q8b tapping Pause can never finish the ride: the bar splits under the finger, and its click lands on Finish', (t) => {
  const { s, stop } = bar(t);
  for (let i = 0; i < 4; i++) { stop.fire('click'); wait(t, 700); }
  assert.deepEqual([s.stops, s.asks.length], [0, 0]);
});

test('Q9 Stop forgets the first press when no second one comes', (t) => {
  const { s, stop } = bar(t);
  stop.fire('click', { pointerType: '' }); wait(t, ASK_MS + 10);
  assert.deepEqual(s.asks, [true, false]);
  stop.fire('click', { pointerType: '' });
  assert.equal(s.stops, 0);
});

test('Q10 before a ride, Start is a plain tap or key', (t) => {
  for (const go of [(b) => thumb(t, b), (b) => key(t, b, 0), (b) => b.fire('click', { pointerType: '' })]) {
    const { s, stop } = bar(t); s.riding = false;
    go(stop); assert.equal(s.starts, 1);
    t.mock.timers.reset();
  }
});

test('Q11 holding the coach strip selects no words either', () => {
  const css = readFileSync(new URL('../../polish.css', import.meta.url), 'utf8');
  const rule = css.slice(css.indexOf('.controls :is(#start, #pause)')).split('}')[0];
  assert.ok(rule.includes('.talk-bar button') && rule.includes('user-select: none'));
});

test('Q12 one bar for every view: no other sheet styles Pause or Stop mid-ride', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  for (const [, sheet] of html.matchAll(/<link rel="stylesheet" href="([\w-]+\.css)"/g)) {
    if (sheet === 'ride-bar.css') continue;
    const css = readFileSync(new URL(`../../${sheet}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(css, /\[data-riding=["']true["']\]\s[^{,]*\.controls[^{,]*(\.lap|\.pause|\.start|#pause|#start)|\.start\[data-(riding|holding)=/, sheet);
  }
  assert.match(readFileSync(new URL('../../ride-bar.css', import.meta.url), 'utf8'), /\.start\[data-holding="true"\]::after \{[^}]*transition: transform var\(--hold\) linear/, 'the fill takes as long as the hold');
});
