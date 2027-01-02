/** The lifting page asks the browser to keep the screen on: from Start to the end, and again each time the page comes back into view, for the browser lets go when it is hidden. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.UTC(2026, 11, 28, 15) });
const heard = [];
document.addEventListener = (t, fn) => { if (t === 'visibilitychange') heard.push(fn); };
const locks = [];
const wakeLock = { request: async () => { const l: EventTarget & { on?: boolean, release?: () => Promise<void> } = new EventTarget(); l.on = true; l.release = async () => { if (l.on) { l.on = false; l.dispatchEvent(new Event('release')); } }; locks.push(l); return l; } };
Object.defineProperty(globalThis, 'navigator', { value: { wakeLock, userAgent: 'test' }, configurable: true });
const on = () => locks.filter((l) => l.on).length;
const settle = async () => { for (let i = 0; i < 5; i += 1) await new Promise((ok) => { setImmediate(ok); }); };
const see = async (state) => { (document as { visibilityState: string }).visibilityState = state; if (state === 'hidden') for (const l of locks) await l.release(); for (const fn of heard) fn(); await settle(); };

test('Q: I look at another window in a rest and come back. Does the screen still stay on?', async () => {
  storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} } }));
  await import('../../src/strength/main.ts');
  await settle();
  assert.equal(on(), 0, 'nothing on yet: it may sleep');
  startWell(mock);
  await settle();
  assert.equal(on(), 1, 'from Start on');
  for (let i = 0; i < 2; i += 1) {
    await see('hidden');
    assert.equal(on(), 0, 'the browser let go');
    await see('visible');
    assert.equal(on(), 1, 'asked for again');
  }
  byId.finish.click();
  if (!byId['sure-go'].hidden) byId['sure-go'].click();
  await settle();
  assert.equal(on(), 0, 'over: it may sleep again');
  await see('hidden');
  await see('visible');
  assert.equal(on(), 0);
});
