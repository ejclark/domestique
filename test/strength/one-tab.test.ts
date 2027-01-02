/** Two tabs and one workout (src/strength/one-tab.ts), each with its own speed. Rider's question: "I opened it again while I'm lifting: does it start my workout twice?" */
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { oneTab } from '../../src/strength/one-tab.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const real = globalThis.BroadcastChannel; let tabs, held, slow;
/** The browser's line between tabs: a tab hears it once it gets round to it. */
class Line {
declare slow: any; constructor() { this.slow = slow; tabs.push(this); } postMessage(data) { for (const t of tabs) if (t !== this && !t.shut) setTimeout(() => t.onmessage?.({ data }), t.slow); } }
/** The browser's locks: kept by the browser, so it knows at once who holds one. */
const locks = { request: async (name, fn) => { held.add(name); await fn(); held.delete(name); }, query: async () => ({ held: [...held].map((name) => ({ name })) }) };
const tab = (late, has) => { slow = late; const t: { on: typeof has, let: number, tab?: { take: () => void; elsewhere: () => Promise<boolean>; } } = { on: has, let: 0 }; t.tab = oneTab({ on: () => t.on, letGo: () => { t.on = false; t.let += 1; }, locks }); return t; };
/** What a tab is told, and after how long. */
async function asked(t) { let said = null, ms = 0; t.tab.elsewhere().then((v) => { said = v; }); for (; said === null && ms < 9000; ms += 50) { mock.timers.tick(50); for (let i = 0; i < 9; i += 1) await null; } return [said, ms]; }

beforeEach(() => { tabs = []; held = new Set(); globalThis.BroadcastChannel = madeUp(Line); mock.timers.enable({ apis: ['setTimeout'] }); });
afterEach(() => { mock.timers.reset(); globalThis.BroadcastChannel = real; });

test('a tab with the workout that answers late still keeps it: the new one doesn’t start it too', async () => {
  const first = tab(900, true); first.tab.take(); const [said] = await asked(tab(0, false));
  assert.equal(said, true); assert.deepEqual([first.on, first.let], [true, 0]);
});
test('one that never answers has it as well: the new one offers to carry on, it doesn’t begin by itself', async () => {
  tab(60000, true).tab.take(); const [said, ms] = await asked(tab(0, false)); assert.equal(said, true); assert.ok(ms <= 5400, `${ms} ms`);
});
test('with no other tab, or one whose workout is over or that was closed, it goes on right away', async () => {
  assert.deepEqual(await asked(tab(0, false)), [false, 150]);
  const over = tab(0, true); over.tab.take(); over.on = false; assert.deepEqual(await asked(tab(0, false)), [false, 150]);
  tab(0, true).tab.take(); tabs.at(-1).shut = true; held.clear(); assert.deepEqual(await asked(tab(0, false)), [false, 150]);
});
test('its own lock is no other tab, and who carries on takes it over', async () => {
  const one = tab(0, true); one.tab.take(); assert.equal((await asked(one))[0], false);
  const two = tab(0, false); two.on = true; two.tab.take(); mock.timers.tick(1); for (let i = 0; i < 9; i += 1) await null;
  assert.deepEqual([one.on, one.let, held.size], [false, 1, 1]);
});
test('a browser without locks does as it did', async () => {
  const t = oneTab({ on: () => false, letGo() {}, locks: undefined }); let said = null; t.elsewhere().then((v) => { said = v; }); mock.timers.tick(150); for (let i = 0; i < 9; i += 1) await null; assert.equal(said, false);
});
