/**
 * The foot of the ride screen holds one button (Eric, Dec 22: "over a third of the screen is eaten up with all these
 * buttons, especially the mic off"), the effort stays a tap away, and the hardware is a row of small icons on top.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEAR, gearStates, gearRow, gearState } from '../../src/gear.js';
import { onNumber, setupEffortPop, OPEN_MS } from '../../src/effort-pop.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const html = read('index.html');

test('Q: With no Claude key, does the ride screen talk about it? No: the strip and its room are gone, the mic icon says off', () => {
  assert.match(read('talk.css'), /\.talk-bar\[data-key='false'\]:not\(\[data-strip='hushed'\]\) \{ display: none; \}/);
  assert.equal(gearStates({ mic: 'off' }).mic, 'off');
  assert.match(read('src/voice-check.js'), /'Optional, add a key', 'Tap to add your Claude key/, 'the pre-flight still says what is missing');
});

test('Q: Is my gear working? Each piece has its own icon and state, never by color alone', () => {
  assert.deepEqual(GEAR.map((g) => g.kind), ['mic', 'voice', 'hr', 'power', 'cadence', 'speed']);
  const riding = { status: { hr: 'connected', power: 'connected' }, live: { hr: 150, watts: 200, rpm: 90 }, turned: true };
  assert.deepEqual(gearStates({ ...riding, mic: 'on' }), { mic: 'on', voice: 'on', hr: 'on', power: 'on', cadence: 'on', speed: 'off' });
  const quiet = gearStates({ ...riding, lost: ['power'], live: { hr: 150, watts: 200, rpm: null } });
  assert.deepEqual([quiet.power, quiet.cadence, quiet.hr], ['lost', 'lost', 'on'], 'linked but silent is lost, and the pedals take the cadence with them');
  assert.equal(gearStates({ ...riding, live: { hr: 150, watts: 0, rpm: null } }).cadence, 'on', 'still legs are not a lost sensor');
  assert.deepEqual(['connected', 'retrying', 'dropped', 'off', undefined].map(gearState), ['on', 'lost', 'lost', 'off', 'off']);
  assert.deepEqual([gearStates({ ...riding, mic: 'on', voice: 'off' })].map((g) => [g.mic, g.voice]), [['on', 'off']], 'hushed, he still listens: two states, two icons');
  assert.match(gearRow({ mic: 'on', voice: 'off' }), /<button[^>]*data-gear="voice" data-state="off" aria-pressed="true" aria-label="Hushed\. Hear the coach again"/);
  const row = gearRow({ hr: 'lost', power: 'on' });
  assert.match(row, /data-gear="hr" data-state="lost" role="img" aria-label="Heart rate strap: lost, no signal"/);
  assert.match(row, /data-gear="speed"[^>]* hidden/, 'a sensor never paired takes no room');
  const css = read('gear.css');
  assert.match(css, /data-state="off"\]::after \{[^}]*rotate\(45deg\)/, 'off is crossed out');
  assert.match(css, /data-state="lost"\]::after \{ content: '!'/, 'lost carries a mark');
});

/** Just enough of a page for the pop: elements that remember their listeners. */
function page() {
  const el = (o = {}) => ({ on: {}, attrs: {}, style: { setProperty() {} }, addEventListener(t, f) { this.on[t] = f; }, setAttribute(k, v) { this.attrs[k] = v; }, getBoundingClientRect: () => ({ top: 700 }), ...o });
  const [ride, bar, btn, controls] = [el(), el(), el(), el()];
  const body = { dataset: {} };
  const timers = [];
  const pop = setupEffortPop({ ride, bar, btn, controls, isRiding: () => true, body, set: (f, ms) => timers.push([f, ms]), clear: () => { timers.length = 0; }, height: () => 800 });
  return { ride, bar, btn, body, timers, pop };
}
/** A tapped element inside a drawing. */
const tapped = ({ box = true, taken = false, marks = false, inMark = false } = {}) => ({ closest: (s) => (s === '[data-effort]' ? (inMark ? {} : null) : s.startsWith('#glance') ? (box ? { querySelector: () => (marks ? {} : null) } : null) : taken ? {} : null) });

test('Q: Too hard mid-interval: how do I change it? Tap your number, and −2 and +2 are there until you leave them alone', () => {
  const p = page();
  assert.equal(p.body.dataset.effort, 'shut');
  p.ride.on.click({ target: tapped() });
  assert.equal(p.body.dataset.effort, 'open');
  assert.equal(p.btn.attrs['aria-expanded'], 'true');
  assert.equal(p.timers[0][1], OPEN_MS);
  p.bar.on.pointerup();
  assert.equal(p.timers.length, 1, 'each tap on it starts the wait again');
  p.timers[0][0]();
  assert.equal(p.body.dataset.effort, 'shut');
  p.btn.on.click();
  p.ride.on.click({ target: tapped() });
  assert.equal(p.body.dataset.effort, 'shut', 'a second tap puts it away');
});

test('a tap meant for something else never opens it', () => {
  assert.equal(onNumber(tapped({ box: false })), false);
  assert.equal(onNumber(tapped({ taken: true })), false, 'a folded number opens its own view');
  assert.equal(onNumber(tapped({ marks: true })), false, 'on Overview the heart rate is not the number being coached');
  assert.equal(onNumber(tapped({ marks: true, inMark: true })), true);
});

test('Q: How would I know it is there? A ± stands in sight on every view, with a full thumb of room', () => {
  assert.match(html, /<button id="effort-tap"[^>]*aria-controls="effort-bar"[^>]*aria-label="Change this step's target"/);
  const css = read('effort-pop.css');
  assert.match(css, /\.effort-tap \{[^}]*width: 48px; height: 48px;/);
  assert.match(css, /\.effort-tap::before \{ content: '\\00b1'/);
  assert.match(read('src/cluster-draw.js'), /class="ov-pm"/, 'Overview draws it beside the number it changes');
  assert.match(read('src/app.js'), /effortPop\.open\(\); \/\/ seen once as the ride starts/);
});

test('the foot of the ride page is the one button: the target bar floats, shut', () => {
  assert.match(read('effort-pop.css'), /:not\(\[data-effort="open"\]\) \.ride > \.effort-bar \{ display: none; \}/);
});
