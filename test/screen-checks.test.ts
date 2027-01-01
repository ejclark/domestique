// Screen checks (tools/layout/screen-checks.mts): each judge catches a planted fault and passes its clean twin, on plain
// boxes; then the in-page probe does the same on today's ride page. The browser part runs with SCREENS=1, in the release check (deploy.yml, job faults).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judgeNear, judgeMoves, judgeCovered, judgeWayBack, judgeDialogs, judgeAnswers, judgeFirst, judgeOrder, targetUnit, raisedBySign, fresh, screens, LIMITS, PLANTED_WALKS, plantedMisses } from '../tools/layout/screen-checks.mts';

let n = 0;
/** A text at (x, y), as wide as its words. */
const text = (say, x, y, size = 14, more = {}) => ({ uid: ++n, say, l: x, t: y, r: x + say.length * size * 0.6, b: y + size * 1.2, size, color: 'w', ctl: 0, head: false, svg: false, pinned: false, on: true, under: null, ...more });
const button = (name, x, y, w = 100, h = 50, more = {}) => ({ uid: ++n, name, face: name, href: '', tag: 'button', l: x, t: y, r: x + w, b: y + h, parent: 1, kind: 'BUTTON.', size: 14, filled: true, edged: true, off: false, toggle: false, look: '', pinned: false, on: true, under: null, ...more });
const screen = (texts = [], controls = [], more = {}) => ({ w: 412, h: 900, tall: 900, inner: 0, y: 0, texts, controls, dialogs: [], tapped: null, ...more });
const pause = () => button('Pause', 20, 800);
const ride = (texts, controls = [pause()], more?) => screen([text('11:32', 20, 20, 20), ...texts], controls, more);
const checks = (list) => list.map((f) => f.check);
/** A copy of a screen, later: the same parts (same uids), changed by `edit`. */
const later = (s, edit: (...a: any[]) => any = () => {}) => { const c = structuredClone(s); edit(c); return c; };

test('near: now and next half a screen apart is caught, one row apart is not', () => {
  const at = (y) => ride([text('1:28', 20, 100, 60), text('left', 200, 140, 20), text('Next: rest 3 min', 20, y)]);
  assert.deepEqual(checks(judgeNear(at(620))), ['near']);
  assert.match(judgeNear(at(620))[0].what, /now and next.*%/);
  assert.deepEqual(judgeNear(at(200)), []);
});

test('near: the number and its target; words of a verdict beside the number count as the target', () => {
  const far = [text('229', 100, 100, 70), text('watts', 110, 185, 12), text('Hold 212–240 W', 20, 600, 28)];
  assert.deepEqual(checks(judgeNear(ride(far))), ['near']);
  assert.deepEqual(judgeNear(ride([...far, text('On target', 300, 150)])), []);
});

test('near: how ready you are stands with the workout pick', () => {
  const at = (y) => screen([text('HRV normal, slept 7 h', 20, y), text('Workout', 20, 700)]);
  assert.deepEqual(checks(judgeNear(at(100))), ['near']);
  assert.deepEqual(judgeNear(at(640)), []);
});

test('moves: a heading or button pushed by what appears is caught; running numbers and what moves by itself are not', () => {
  const a = ride([text('Overview', 150, 30, 14, { head: true }), text('Heart rate', 20, 300), text('228', 20, 330, 40)]);
  assert.deepEqual(judgeMoves(a, later(a, (s) => { s.texts[3].say = '231'; s.texts.push(text('Nice', 20, 500)); })), []);
  assert.match(judgeMoves(a, later(a, (s) => { s.texts[1].t += 11; s.texts[1].b += 11; }))[0].what, /"Overview" moved 11 px down/);
  const pushed = later(a, (s) => { s.controls[0].t -= 60; s.controls[0].b -= 60; });
  assert.match(judgeMoves(a, pushed)[0].what, /button "Pause" moved 60 px up/);
  const before = later(a, (s) => { s.controls[0].t += 30; s.controls[0].b += 30; });
  assert.deepEqual(judgeMoves(a, pushed, before), [], 'it was already moving with nothing done');
});

test('moves: a list that unfolds below the tap before a ride is no fault; the same during a ride is', () => {
  const make = (extra) => screen([text('Settings', 20, 300), ...extra], [button('Change', 20, 200), button('Start', 20, 400)]);
  const down = (a) => later(a, (s) => { for (const x of [...s.texts, s.controls[1]]) if (x.t >= 250) { x.t += 80; x.b += 80; } s.tapped = { uid: a.controls[0].uid, name: 'Change', face: 'Change' }; });
  const calm = make([]); assert.deepEqual(judgeMoves(calm, down(calm)), []);
  const riding = make([text('11:32', 20, 20)]); riding.controls.push(pause());
  assert.ok(judgeMoves(riding, down(riding)).length);
});

/** Pause on Overview: the watts, the step, the heart at the foot, the bar; then the sign over the bar and the heart up by `rise`. */
const onOverview = () => ride([text('Power', 20, 100, 14, { svg: true }), text('On target', 300, 160, 20, { svg: true }), text('Next: rest', 20, 400, 20, { svg: true }),
  text('Heart', 20, 600, 14, { svg: true }), text('bpm', 80, 600, 14, { svg: true }), text('142', 20, 630, 60, { svg: true })]);
const paused = (a, rise = 80, edit: (...a: any[]) => any = () => {}) => later(a, (s) => { for (const x of s.texts.slice(4)) { x.t -= rise; x.b -= rise; } s.texts.push(text('Paused', 60, 740, 40)); s.controls[0].name = s.controls[0].face = 'Resume'; edit(s); });

test('moves: the Paused sign may raise the last group of numbers by its own height, whole, and by nothing else', () => {
  const a = onOverview(); const moved = (b) => judgeMoves(a, b).map((f) => f.what);
  assert.equal(raisedBySign(a, paused(a)).size, 3, 'the heart and its words, not the watts or the step');
  assert.deepEqual(moved(paused(a)), []);
  for (const px of [60, 76, 78, 82, 84, 100, -80]) assert.match(moved(paused(a, px))[0], /"Heart" moved/, `${px} px`);
  assert.match(moved(paused(a, 80, (s) => { s.texts[4].t += 80; s.texts[4].b += 80; }))[0], /"bpm" moved 80 px up/, 'its label left behind');
  assert.match(moved(paused(a, 80, (s) => { s.texts[5].l += 9; s.texts[5].r += 9; }))[0], /moved 80 px up, and 2 more/, 'and aside');
  assert.match(moved(paused(a, 80, (s) => { s.texts[3].t -= 80; s.texts[3].b -= 80; }))[0], /"Next: rest" moved 80 px up$/, 'the step rose too, and only the step is a fault');
  assert.match(moved(paused(a, 80, (s) => { s.texts[1].t -= 80; s.texts[1].b -= 80; }))[0], /"Power" moved 80 px up$/);
  assert.match(moved(paused(a, 80, (s) => { s.texts.pop(); }))[0], /"Heart" moved 80 px up/, 'no sign, no excuse');
  assert.match(moved(paused(a, 80, (s) => { for (const x of s.texts.slice(4, 6)) { x.t += 80; x.b += 80; } }))[0], /"142" moved 80 px up/, 'the number went without its label');
  // the coach's strip between the drawing and the bar has the 8 px of air already
  const spoken = onOverview(); spoken.texts.push(text('Zone 5, on target', 20, 700, 30));
  assert.deepEqual(judgeMoves(spoken, later(spoken, (s) => { for (const x of s.texts.slice(4, 7)) { x.t -= 72; x.b -= 72; } for (const x of s.texts.slice(7)) { x.t -= 72; x.b -= 72; } s.texts.push(text('Paused', 60, 740, 40)); s.controls[0].name = s.controls[0].face = 'Resume'; })).filter((f) => /Heart|bpm|142/.test(f.what)), []);
  assert.match(moved(paused(a, 72))[0], /"Heart" moved 72 px up/, 'without the strip that is 8 px short');
  // a drawing made anew has new elements: found by their words, never excused because they can't be found
  const anew = (s) => { for (const x of s.texts) x.uid += 1000; };
  assert.deepEqual(moved(paused(a, 80, anew)), []);
  assert.match(moved(paused(a, 100, anew))[0], /"Heart" moved 100 px up/);
  assert.match(moved(paused(a, 80, (s) => { s.controls[0].on = false; }))[0], /button "Pause" moved out of sight/);
  assert.match(moved(later(paused(a), (s) => { s.controls[0].name = 'Pause'; s.controls[0].t -= 80; s.controls[0].b -= 80; }))[0], /button "Pause" moved 80 px up/);
});

test("moves: the sign's height is the one paused.css draws", () => {
  const css = readFileSync(new URL('../paused.css', import.meta.url), 'utf8');
  const px = (re) => Number(re.exec(css)?.[1]);
  assert.equal(px(/:root \{ --sign: (\d+)px; \}/) + px(/height: var\(--sign\); margin: (\d+)px 0 0;/), LIMITS.sign);
});

test('covers: a bubble over live numbers is caught, still and as a change; a bar over a scrolling page is not', () => {
  const over = { hits: 9, by: 'Nice and steady', share: 0.1, pinned: true };
  const a = ride([text('187 bpm', 20, 500)]); const b = later(a, (s) => { s.texts[1].under = over; });
  assert.deepEqual(checks(judgeMoves(a, b)), ['covers']);
  assert.deepEqual(checks(judgeCovered(b)), ['covers']);
  assert.deepEqual(judgeCovered({ ...b, tall: 2000 }), []);
  assert.deepEqual(judgeCovered(a), []);
});

test('way back: a lap counted on one tap needs an Undo; a toggle does not', () => {
  const a = ride([], [button('Lap', 20, 700), pause()]); const tapped = { uid: a.controls[0].uid, name: 'Lap', face: 'Lap' };
  const b = later(a, (s) => { s.controls[0].face = s.controls[0].name = 'Lap 2'; s.tapped = tapped; });
  assert.match(judgeWayBack(a, b)[0].what, /"Lap" counted up to "Lap 2"/);
  assert.deepEqual(judgeWayBack(a, later(b, (s) => { s.controls.push(button('Undo', 200, 700)); })), []);
  assert.deepEqual(judgeWayBack(a, later(b, (s) => { s.controls[0].toggle = true; })), []);
});

test('way back: a tile that opens another screen, or a sheet, needs a visible Back or Close', () => {
  const a = screen([text('Try an experiment', 20, 80), text('New bests', 20, 200)], [button('New bests', 20, 180)]);
  const open = (controls) => screen([text('Says when you beat a record', 20, 80)], controls, { tapped: { uid: a.controls[0].uid, name: 'New bests', face: 'New bests' } });
  assert.deepEqual(checks(judgeWayBack(a, open([]))), ['wayback']);
  assert.deepEqual(judgeWayBack(a, open([button('Back', 20, 20)])), []);
  const sheet = (c) => screen([], [c], { dialogs: [{ name: 'Settings', l: 0, t: 100, r: 412, b: 900, controls: [c.uid] }] });
  assert.deepEqual(checks(judgeDialogs(sheet(button('Save', 20, 700)))), ['wayback']);
  assert.deepEqual(judgeDialogs(sheet(button('×', 360, 110, 48, 48))), []);
});

test('answers: only running numbers changed is caught; a mic that lit up for a moment is an answer', () => {
  const a = ride([text('228', 20, 100, 60)], [button('Microphone on', 300, 20), pause()]);
  const same = later(a, (s) => { s.texts[1].say = '231'; s.texts[0].say = '11:34'; });
  assert.deepEqual(checks(judgeAnswers(a, same)), ['answers']);
  assert.deepEqual(judgeAnswers(a, same, later(a, (s) => { s.controls[0].look = 'lit'; })), []);
});

test('order: heart rate first when it coaches the ride', () => {
  const groups = (first, second, unit) => ride([text(first, 20, 100), text(second, 20, 300), text(`Hold 130–150 ${unit}`, 20, 500)]);
  assert.deepEqual(checks(judgeOrder(groups('Power', 'Heart rate', 'bpm'))), ['order']);
  assert.deepEqual(judgeOrder(groups('Heart rate', 'Power', 'bpm')), []);
  assert.deepEqual(judgeOrder(groups('Power', 'Heart rate', 'W')), []);
  assert.equal(targetUnit(groups('Power', 'Heart rate', 'bpm')), 'bpm');
});

test('first: Pause under the fold, a long page mid-ride, Start under the fold, a front door that never says sign in', () => {
  assert.deepEqual(checks(judgeFirst(ride([], [button('Pause', 20, 950, 100, 50, { on: false })], { tall: 1000 }))), ['first']);
  assert.deepEqual(checks(judgeFirst(ride([], [pause()], { tall: 1300 }))), ['first']);
  assert.deepEqual(judgeFirst(ride([])), []);
  assert.deepEqual(checks(judgeFirst(screen([], [button('Start ride', 20, 1250, 300, 60, { on: false })], { tall: 1400 }))), ['first']);
  assert.deepEqual(judgeFirst(screen([], [button('Start ride', 20, 700, 300, 60)], { tall: 1400 })), []);
  const door = (last) => screen([], [...['ride', 'lift', 'dinner'].map((x, i) => button(x, 20, 100 + i * 100, 100, 50, { href: `${x}.html` })), last]);
  assert.deepEqual(checks(judgeFirst(door(button('Only on this device', 20, 860)))), ['first']);
  assert.deepEqual(judgeFirst(door(button('Sign in', 300, 20))), []);
});

const skip = !process.env.SCREENS ? 'set SCREENS=1 to run it' : false; // asked for and no Chrome: it fails
test("in the page: faults planted in today's ride are found, and its clean twin passes", { skip }, async () => {
  const over = `document.querySelector('[data-view-pill="overview"]').click()`;
  const css = (t) => `const s = document.createElement('style'); s.textContent = ${JSON.stringify(t)}; document.head.append(s)`;
  const bubble = `const d = document.createElement('div'); d.textContent = 'Nice and steady'; d.style.cssText = 'position:fixed;left:0;right:0;top:80px;height:120px;background:#123;z-index:99'; document.body.append(d)`;
  const r = await screens({ walks: [
    { ride: 'power', stops: [{ id: 'clean', go: over }, { id: 'nothing done', change: true }, { id: 'pushed', go: css('#pause{transform:translateY(-20px)}'), change: true }] },
    { ride: 'power', stops: [{ id: 'start', go: over }, { id: 'bubble', go: bubble, change: true }, { id: 'long', go: css('body{min-height:1500px!important;height:1500px!important;overflow:auto!important}html{height:auto!important;overflow:auto!important}') }] },
  ] });
  const by = Object.fromEntries(r.results.map((x) => [x.id, x.findings]));
  assert.deepEqual(by.clean, []);
  assert.deepEqual(by['nothing done'], []);
  assert.ok(by.pushed.some((f) => f.check === 'moves' && /Pause/.test(f.what)), JSON.stringify(by.pushed));
  assert.ok(by.bubble.some((f) => f.check === 'covers' && /Nice and steady/.test(f.what)), JSON.stringify(by.bubble));
  assert.ok(by.long.some((f) => f.check === 'first'), JSON.stringify(by.long));
});

test('a known fault passes, the same check on another part does not', () => {
  const f = (what) => ({ id: 'lifting page', findings: [{ check: 'first', sure: 'high', what }] });
  assert.deepEqual(fresh(f('the main button "Start Day A" is below the first screen')), []);
  assert.equal(fresh(f('the main button "Begin" is below the first screen')).length, 1);
});

test('in the page: Pause on Overview passes, and each fault put into it is seen', { skip }, async () => {
  const { results } = await screens({ walks: PLANTED_WALKS });
  assert.deepEqual(plantedMisses(results), [], JSON.stringify(results));
});
