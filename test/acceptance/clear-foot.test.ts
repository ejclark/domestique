/**
 * The foot of the ride screen holds one button (Eric, Dec 22: "over a third of the screen is eaten up with all these
 * buttons, especially the mic off"), the effort stays a tap away, and the mic and the coach's voice
 * are two buttons on top.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SWITCHES, gearRow, lostHtml, lostSaid, lostSensors, setupGear, SIGN_MS } from '../../src/gear.ts';
import { onNumber, setupEffortPop, OPEN_MS } from '../../src/effort-pop.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const html = read('ride.html');

/** A corner to fill: enough of an element for setupGear. */
function corner() {
  const el = () => ({ dataset: {} as DOMStringMap, attrs: {}, on: {} as Record<string, () => void>, hidden: true, innerHTML: '', setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { this.on[t] = f; } });
  const [mark, mic, voice] = [el(), el(), el()];
  const taps = [];
  const gear = setupGear(madeUp({ set innerHTML(v) {}, children: [mark, mic, voice] }), { mic: () => taps.push('mic'), voice: () => taps.push('voice') });
  return { mark, mic, voice, taps, ...gear };
}

test('Q: With no Claude key, does the ride screen talk about it? No: only the crossed-out mic, and a tap on it says why', () => {
  assert.match(html, /id="coach-me"[^>]* hidden /, 'no coach to ask');
  assert.match(read('src/talk-ui.ts'), /const flipMic = \(\) => \{\s*onTap\(\);\s*if \(!loadClaude\(storage\)\) \{\s*show\(NO_KEY, 'error'\);/);
  assert.match(read('src/voice-check.ts'), /'Optional, add a key', 'Tap to add your Claude key/, 'the pre-flight still says what is missing');
});

test('Q: How do I mute the mic, or the coach? Tap its icon: two switches, two states, crossed out when off', () => {
  assert.deepEqual(SWITCHES.map((s) => s.kind), ['mic', 'voice']);
  assert.match(gearRow(), /<button type="button" class="gear-sw" id="gear-\w+" data-gear="mic"[^>]*aria-label="Microphone on\. Tap to mute"/);
  const c = corner();
  c.mic.on.click(); c.voice.on.click(); assert.deepEqual(c.taps, ['mic', 'voice']);
  c.paint({ mic: 'on', voice: 'off' });
  assert.deepEqual([c.mic.dataset.state, c.voice.dataset.state], ['on', 'off'], 'hushed, the coach still listens');
  assert.equal(c.voice.attrs['aria-label'], 'Coach hushed. Tap to hear the coach');
  const css = read('gear.css');
  for (const [k, off] of [['mic', 'mic-off'], ['voice', 'sound-off']]) assert.match(css, new RegExp(`data-gear="${k}"\\]\\[data-state="off"\\] \\{ --g: var\\(--${off}\\)`), 'a shape, not only a color');
});

test('Q: Can a sweaty thumb hit them? 48 px across, 8 px apart, and a tap area of 9.2 mm or more on his phone', () => {
  const css = read('gear.css');
  assert.match(css, /\.gears \{ display: flex; gap: 8px;/); assert.match(css, /\.gears > \.gear-sw \{[^}]*width: 48px; height: 48px;/);
  const MM = 66.7 / 412; // a Pixel 6's glass is 1080 dots wide at 411 to the inch, shown as 412 px
  for (const [, t, r, b, l] of css.matchAll(/\.gear-sw(?::last-child)?::after \{[^}]*inset: -(\d+)px -(\d+)px -(\d+)px -(\d+)px/g)) {
    assert.ok((44 + Number(t) + Number(b)) * MM >= 9.2 && (44 + Number(l) + Number(r)) * MM >= 9.2, `${44 + Number(l) + Number(r)} px`);
  }
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, '').split('.gear-sw {')[1], /gear-sw[^{]*\{[^}]*border: /, 'one border in every state, or the tap area shrinks with it');
  assert.equal([...css.matchAll(/\.gear-sw(?::last-child)?::after \{[^}]*inset/g)].length, 2);
});

test('Q: Did a sensor drop out? Nothing shows while all is well; a lost one is a filled mark with its icon and a word', () => {
  assert.deepEqual(lostSensors([]), []); assert.equal(lostSaid([]), '');
  const c = corner();
  c.paint({ mic: 'on', voice: 'on', lost: [] }); assert.equal(c.mark.hidden, true);
  c.paint({ mic: 'on', voice: 'on', lost: ['hr'] });
  assert.equal(c.mark.hidden, false); assert.match(c.mark.innerHTML, /data-gear="hr"><\/i>lost$/); assert.equal(c.mark.attrs['aria-label'], 'Heart rate strap lost, no signal');
  c.paint({ mic: 'on', voice: 'on', lost: [] }); assert.equal(c.mark.hidden, true, 'and it goes when the strap is back');
  assert.equal(lostSaid(lostSensors(['power', 'hr'])), 'Heart rate strap and Power pedals lost, no signal');
  assert.match(lostHtml(lostSensors(['power', 'hr'])), /"hr"><\/i><i class="gear" data-gear="power"><\/i>!$/);
  assert.match(read('gear.css'), /\.gear-lost \{[^}]*background: var\(--warn\)/);
  assert.match(read('src/app.ts'), /gear\.paint\(\{[^}]*lost: sensors\.watch\.lostKinds\(\)/, 'only one that has read this ride: pedals left at home are not news');
});

test('Q: Did it hear me? The mic answers: a ring while I talk, a question mark when it could not make out what I asked the coach', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const c = corner();
  c.sign('you'); assert.equal(c.mic.dataset.sign, 'you'); t.mock.timers.tick(SIGN_MS.you); assert.equal(c.mic.dataset.sign, undefined);
  c.sign('missed'); c.sign('you'); assert.equal(c.mic.dataset.sign, 'missed', 'a class talking on does not wipe it');
  t.mock.timers.tick(SIGN_MS.missed); assert.equal(c.mic.dataset.sign, undefined);
});

test('Q: How do I ask the coach how it is going? A button in the step it is about, on every ride view', () => {
  assert.match(html, /<button id="coach-me"[^>]*aria-label="Ask the coach: how am I doing, and what next\?"/);
  assert.match(read('effort-pop.css'), /\.coach-me \{[^}]*width: 60px; height: 52px;/);
  assert.match(html, /id="coach-me"[^>]*>How am I doing\?<\/button>/, 'it says what it asks: "Coach" left a rider wondering what it was');
  assert.match(read('src/step-stack.ts'), /class="ss-coach"/, 'Overview keeps its place free inside the step');
});

/** Just enough of a page for the pop: elements that remember their listeners. */
function page() {
  const el = (o = {}) => ({ on: {} as Record<string, (e?: object) => void>, attrs: {}, style: { setProperty() {} }, addEventListener(t, f) { this.on[t] = f; }, setAttribute(k, v) { this.attrs[k] = v; }, getBoundingClientRect: () => ({ top: 700 }), ...o });
  const [ride, bar, btn, controls] = [el(), el(), el(), el()];
  const body = { dataset: {} as Record<string, string> };
  const timers = [];
  const pop = setupEffortPop(madeUp({ ride, bar, btn, foot: () => controls, isRiding: () => true, body, set: (f, ms) => timers.push([f, ms]), clear: () => { timers.length = 0; }, height: () => 800 }));
  return { ride, bar, btn, body, timers, pop };
}
/** A tapped element inside a drawing. */
const tapped = ({ box = true, taken = false, marks = false, inMark = false }: { box?: boolean; taken?: boolean; marks?: boolean; inMark?: boolean } = {}) => ({ closest: (s) => (s === '[data-effort]' ? (inMark ? {} : null) : s.startsWith('#glance') ? (box ? { querySelector: () => (marks ? {} : null) } : null) : taken ? {} : null) });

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
  assert.match(read('src/cluster-draw.ts'), /class="ov-pm"/, 'Overview draws it beside the number it changes');
  assert.match(css, /\nbody:has\(#cluster-view \.ov-pm\) \.effort-tap \{ top: var\(--y\); left: var\(--x\);/, 'and the real one stands on it, riding or paused');
  assert.match(read('src/app.ts'), /effortPop\.open\(\); \/\/ seen once as the ride starts/);
});

test('the foot of the ride page is the one button: the target bar floats, shut', () => {
  assert.match(read('effort-pop.css'), /:not\(\[data-effort="open"\]\) \.ride > \.effort-bar \{ display: none; \}/);
});
