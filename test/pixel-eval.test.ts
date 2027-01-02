// Pixel riders (tools/pixel-eval): which states get shot, what the harness
// feeds the real app, the manifest's shape, and prompts that carry no key.
// No Chrome needed: the in-page harness runs here on a stand-in window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { loadBank } from '../tools/ux-eval/bank.mts';
import { STARTER_IDS, selectTasks, liveState, seedStorage, rideSpec, shotPlan, manifest, evidenceOn, stateKey, screenState, SUMMARY_RIDES } from '../tools/pixel-eval/shoot.mts';
import { install, harnessSource } from '../tools/pixel-eval/harness.mts';
import { promptFor, promptsFor, HEAD } from '../tools/pixel-eval/prompts.mts';
import { parseHeartRate, parseCyclingPower } from '../src/ble-parse.ts';

const bank = loadBank();
const byId = (id) => bank.tasks.find((t) => t.id === id);
/** What install() puts on a window. */
type Driven = { requestAnimationFrame(go: () => void): void, speechSynthesis: { speak(line: { text: string }): void }, navigator: Navigator, __px: Loose };
const EPOCH = Date.UTC(2026, 11, 18, 23, 0);
const ROOT = pathToFileURL(new URL('..', import.meta.url).pathname).href;

/** A window just big enough for the harness: a Start button, a ride clock, storage. */
function fakeWindow() {
  const store = new Map();
  const clicks = [];
  const els = { start: { click: () => clicks.push(win.Date.now()) }, clock: { textContent: '0:00' } };
  const win = {
    Date, setTimeout, clearTimeout, setInterval, clearInterval,
    performance: {} as Record<string, () => void>, navigator: {}, EventTarget, Event, MessageChannel,
    location: { protocol: 'http:' },
    localStorage: { setItem: (k, v) => store.set(k, String(v)), getItem: (k) => store.get(k) ?? null },
    addEventListener() {},
    document: { baseURI: ROOT, getElementById: (id) => els[id] ?? null },
  };
  return { win, store, clicks } as { win: typeof win & Driven, store: typeof store, clicks: typeof clicks };
}

test('the starter five are live tasks the harness can reach, nothing skipped', () => {
  const { tasks, skipped } = selectTasks(bank, STARTER_IDS);
  assert.deepEqual(tasks.map((t) => t.id), STARTER_IDS);
  assert.deepEqual(skipped, []);
});

test('screens not built yet, unknown ids and unsupported options are skipped with a reason', () => {
  const summary = bank.tasks.find((t) => t.screen === 'summary' && !SUMMARY_RIDES[t.state?.ride]);
  const dropped = bank.tasks.find((t) => t.screen === 'live' && t.state?.drop);
  const { tasks, skipped } = selectTasks(bank, [summary.id, 'nope-99', ...(dropped ? [dropped.id] : [])]);
  assert.equal(tasks.length, 0);
  assert.match(skipped[0].why, /summary ride .* not built/);
  assert.match(skipped[1].why, /not in the bank/);
  if (dropped) assert.match(skipped[2].why, /drop/);
});

test('a state gets the text screens\' defaults, and equal states share one ride', () => {
  assert.deepEqual(liveState({ at: 700 }), { plan: 'vo2', mode: 'power', persona: 'steady', at: 700, profile: 'owner', view: 'overview', seed: 7 });
  assert.equal(stateKey(byId('live-03').state), stateKey(byId('live-10').state));
  const plan = shotPlan(selectTasks(bank).tasks, ['day', 'night']);
  assert.equal(plan.length, 8, '4 distinct states x 2 themes');
  const shared = plan.find((s) => s.tasks.includes('live-03') && s.theme === 'night');
  assert.deepEqual(shared.files, ['live-03-night.png', 'live-10-night.png']);
});

test('P-338: the start screen (sensors live or quiet) and the strap-only summary are shot; other kinds say why not', () => {
  const { tasks, skipped } = selectTasks(bank, ['start-02', 'sum-06']);
  assert.deepEqual(tasks.map((t) => t.id), ['start-02', 'sum-06']);
  assert.deepEqual(skipped, []);
  assert.deepEqual(screenState(byId('start-02')), { plan: 'vo2', mode: 'power', profile: 'new', hr: 'live', power: 'quiet' });
  assert.deepEqual(screenState(byId('sum-06')), { plan: 'steady', mode: 'hr', persona: 'steady', at: 3600, quiet: ['power'], profile: 'owner', ride: 'strap' });
  const off = selectTasks({ tasks: [{ id: 'x', screen: 'start', state: { hr: 'off', power: 'live' } }] }, ['x']);
  assert.match(off.skipped[0].why, /hr "off" not built/);
  const plan = shotPlan(tasks, ['day']);
  assert.deepEqual(plan.map((p) => p.screen), ['start', 'summary']);
  assert.deepEqual(shotPlan(selectTasks(bank, ['live-10']).tasks, ['day'])[0].state, liveState(byId('live-10').state), 'live states unchanged');
});

test('storage seeds set mode, plan, theme, profile and the two known sensors', () => {
  const s = seedStorage(byId('live-08').state, 'night');
  const coach = JSON.parse(s['ride-coach:coach']);
  assert.equal(coach.mode, 'hr');
  assert.deepEqual(coach.anchors, { hr: 190, power: 200, lthr: 173 });
  assert.deepEqual(coach.bands.hr, [133, 151]);
  assert.equal(s['ride-coach:plan'], 'steady');
  assert.equal(s['ride-coach:theme'], 'night');
  assert.equal(s['ride-coach:view'], 'overview', 'the view a ride opens on');
  assert.equal(seedStorage(byId('live-12').state, 'day')['ride-coach:view'], 'all');
  assert.equal(s['ride-coach:device:hr'], 'px-hr');
  assert.equal(s['ride-coach:device:power'], 'px-power');
  const fresh = JSON.parse(seedStorage(byId('live-03').state, 'day')['ride-coach:coach']);
  assert.equal(fresh.anchors.lthr, undefined, 'the new rider has no threshold heart rate');
  assert.deepEqual(fresh.anchorsAt, {}, 'and their numbers are undated guesses');
});

test('the ride spec carries the persona, second, coached band and the rider\'s heart', () => {
  assert.deepEqual(rideSpec(byId('live-11').state), { at: 290, persona: 'stopper', seed: 7, plan: 'steady', mode: 'power', ftp: 200, maxHr: 190, lthr: 173, heart: {}, band: [155, 180] });
  // a task's hot heart rides along, so the page shot shows the same near max as the text screen
  assert.deepEqual(rideSpec(byId('live-06').state).heart, { hrShift: 30, from: 980 });
});

test('evidence is checked against the page text, group by group', () => {
  const t = byId('live-01');
  assert.equal(evidenceOn(t, 'Interval 1 of 5  On target  212–240 W').ok, true);
  assert.deepEqual(evidenceOn(t, 'On target').missing, [['212\\s*(–|-|to)\\s*240']]);
});

test('the manifest lists one entry per task and theme, with its checks', () => {
  const { tasks, skipped } = selectTasks(bank, ['live-03', 'live-10']);
  const shots = shotPlan(tasks, ['day']).map((s) => ({ ...s, ok: true, clock: '11:40', heard: [{ ago: 3, text: 'Hold it.' }], text: 'Z5 target  1:20 left', inView: 'Z5 target' }));
  const m = manifest({ commit: 'abc1234', tasks, skipped, shots });
  assert.equal(m.version, 1);
  assert.deepEqual(m.viewport, { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true }, 'the Pixel 6, the primary test device');
  assert.deepEqual(m.tasks.map((e) => [e.id, e.file]), [['live-03', 'live-03-day.png'], ['live-10', 'live-10-day.png']]);
  for (const e of m.tasks) for (const k of ['id', 'theme', 'file', 'state', 'ok', 'clock', 'heard', 'checks', 'error']) assert.ok(k in e, `${e.id} has ${k}`);
  assert.equal(m.tasks[0].checks.ok, true);
  assert.equal(m.tasks[0].inView.ok, false, 'live-03\'s 1:20 is on the page but not on the first screen');
  assert.equal(m.tasks[0].inView.text, 'Z5 target');
});

test('a prompt names the image and the question, never the key or the screen text', () => {
  const shots = selectTasks(bank).tasks.map((t) => ({ id: t.id, theme: 'day', file: `${t.id}-day.png`, ok: true, heard: [{ ago: 5, text: 'Back in your band.' }], screenText: 'ON TARGET 212–240 W 1:20' }));
  const list = promptsFor({ tasks: shots }, bank, { images: '/tmp/pixel' });
  assert.equal(list.length, 5);
  for (const p of list) {
    const t = byId(p.id);
    assert.ok(p.text.includes(`/tmp/pixel/${t.id}-day.png`));
    assert.ok(p.text.includes(t.question));
    assert.ok(!p.text.includes(t.key), `${t.id} prompt holds its key`);
    assert.ok(!/212–240|1:20 /.test(p.text), `${t.id} prompt holds screen text`);
    assert.ok(!p.text.includes(t.where) || t.where.split(',').length <= 2, 'the scorer\'s full "where" stays out');
  }
  assert.match(HEAD, /\[\{"id": "<task id>", "answer": "\.\.\.", "ease": <1-7>\}\]/);
  const failed = promptsFor({ tasks: [{ ...shots[0], ok: false }] }, bank, { images: '/x' });
  assert.equal(failed.length, 0, 'a failed shot gets no prompt');
});

test('a prompt with no voice lines says so', () => {
  const t = byId('live-01');
  assert.match(promptFor(t, bank.personas, { image: '/x.png' }), /not heard anything/);
});

test('harness: virtual timers run in due order, ties in the order set, frames flush each step', async () => {
  const { win } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  assert.equal(win.Date.now(), EPOCH);
  assert.equal(new win.Date().getTime(), EPOCH);
  assert.ok(new win.Date() instanceof Date);
  const order = [];
  win.setTimeout(() => order.push('b@200'), 200);
  win.setTimeout(() => order.push('a@100'), 100);
  const iv = win.setInterval(() => order.push(`tick@${win.Date.now() - EPOCH}`), 1000);
  win.setTimeout(() => order.push('c@1000'), 1000);
  let frames = 0;
  const frame = () => { frames++; win.requestAnimationFrame(frame); };
  win.requestAnimationFrame(frame);
  await px.advance(2000);
  win.clearInterval(iv);
  assert.deepEqual(order, ['a@100', 'b@200', 'tick@1000', 'c@1000', 'tick@2000']);
  assert.equal(frames, 20, 'a frame every 100 virtual ms');
  assert.equal(win.performance.now(), 2000);
});

test('harness: hold parks the clock at a fixed instant and re-sets boot timers, however long boot took (P-225)', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const run = async (bootMs) => {
    const { win } = fakeWindow();
    const px = install(win, { epoch: EPOCH }); // the pump follows real time, as while a page boots
    await wait(bootMs);
    const ticks = [];
    win.setInterval(() => ticks.push(win.Date.now() - EPOCH), 500); // set mid-boot, at a machine-speed-dependent phase
    win.setTimeout(() => ticks.push(`once@${win.Date.now() - EPOCH}`), 700);
    await wait(60);
    const at = px.hold();
    ticks.length = 0;
    await wait(120);
    const still = win.Date.now() - EPOCH; // the pump has stopped: real time no longer moves the clock
    await px.advance(1600);
    return { at, still, ticks, again: px.hold() };
  };
  const fast = await run(40);
  const slow = await run(330);
  assert.equal(fast.at, 30000);
  assert.equal(fast.still, 30000);
  assert.deepEqual(fast.ticks, [30500, 'once@30700', 31000, 31500]);
  assert.equal(fast.again, 31600, 'a second hold changes nothing');
  assert.deepEqual(slow, fast, 'a slower boot draws the same timeline');
});

test('harness: fake sensors speak the BLE formats the app parses', async () => {
  const { win } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  const devs = await win.navigator.bluetooth.getDevices();
  assert.deepEqual(devs.map((d) => d.id), ['px-hr', 'px-power', 'px-wheel']);
  const server = await devs[1].gatt.connect();
  const ch = await (await server.getPrimaryService(0x1818)).getCharacteristic(0x2a63);
  const got = [];
  ch.addEventListener('characteristicvaluechanged', (e) => got.push(parseCyclingPower(e.target.value)));
  await ch.startNotifications();
  ch.emit(px.encode.powerPacket(226, 49.2, 70000, 5000));
  assert.equal(got[0].watts, 226);
  assert.equal(got[0].leftPct, 49);
  assert.deepEqual(got[0].crank, { revs: 70000 & 0xffff, time: 5000 });
  assert.deepEqual(got[0].fields, ['pedal-balance', 'balance-ref-left', 'crank-revs']);
  const hr = px.encode.hrPacket(162.4);
  assert.deepEqual(parseHeartRate(new DataView(hr.buffer)), { bpm: 162, rrMs: [] });
  await assert.rejects(server.getPrimaryService(0x180d));
});

test('harness: speech is kept, not played, and seeds land in storage', () => {
  const { win, store } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false, storage: { 'ride-coach:theme': 'night' } });
  win.speechSynthesis.speak({ text: 'On target.' });
  assert.deepEqual(px.heard, [{ t: EPOCH, text: 'On target.' }]);
  assert.equal(store.get('ride-coach:theme'), 'night');
});

test('harness: the injected source is self-contained', () => {
  const { win } = fakeWindow();
  new Function('window', harnessSource({ epoch: EPOCH, pump: false }))(win);
  assert.equal(typeof win.__px.ride, 'function');
  assert.equal(win.Date.now(), EPOCH);
});

test('harness: live-03 rides the full VO2 plan to 1:20 left in interval 1, on target', async () => {
  const { win, clicks } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  const r = await px.ride(rideSpec(byId('live-03').state));
  assert.deepEqual(clicks, [EPOCH], 'Start pressed once, at the start');
  assert.equal(r.readings, 700, 'one reading a second up to the task\'s second');
  assert.equal(r.rideMs, 700400);
  const last10 = px.readings.slice(-10).map((x) => x.watts);
  const avg = last10.reduce((a, b) => a + b, 0) / 10;
  assert.ok(avg >= 212 && avg <= 240, `interval watts ${avg} inside 212–240 (Z5, 106–120% of 200 W)`);
  assert.ok(px.readings.slice(500, 590).every((x) => x.watts < 160), 'still warming up before 600 s');
});

test('harness: live-11 stopper has stood still for the last 20 s at 290 s', async () => {
  const { win } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  await px.ride(rideSpec(byId('live-11').state));
  assert.equal(px.readings.length, 290);
  assert.ok(px.readings.slice(270).every((x) => x.watts === 0 && x.rpm === 0), 'stopped from 270 s');
  assert.ok(px.readings[269].watts > 100, 'riding the 155 W band mid just before');
});

test('harness: live-08 eager rider coached by heart rate rides over the 151 bpm band top, under max', async () => {
  const { win } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  await px.ride(rideSpec(byId('live-08').state));
  const hr = px.readings.at(-1).hr;
  assert.ok(hr > 151 && hr < 190, `heart rate ${hr}`);
});

test('harness: before a ride, a live strap reads and quiet pedals send nothing (start-02)', async () => {
  const { win } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  const got = { hr: 0, power: 0 };
  px.chars['px-hr'].addEventListener('characteristicvaluechanged', () => got.hr++);
  px.chars['px-power'].addEventListener('characteristicvaluechanged', () => got.power++);
  await px.sensors({ live: ['hr'], secs: 9 });
  assert.deepEqual(got, { hr: 9, power: 0 });
  assert.ok(px.now - EPOCH >= 9000, 'past the 6 s quiet threshold on the held clock');
});

test('harness: a quiet sensor stays silent through a ride (strap-only summary)', async () => {
  const { win } = fakeWindow();
  const px = install(win, { epoch: EPOCH, pump: false });
  let power = 0;
  px.chars['px-power'].addEventListener('characteristicvaluechanged', () => power++);
  await px.ride({ ...rideSpec(screenState(byId('sum-06'))), at: 120, quiet: ['power'] });
  assert.equal(power, 0);
  assert.ok(px.readings.at(-1).hr > 100, 'the strap still reads');
});
