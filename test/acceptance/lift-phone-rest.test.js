/**
 * The rest on a phone held upright, "Lifter first" (Eric's pick, Dec 29). What he asks of it with the phone two steps away: what do I get, or is it
 * the same; which lift; how many; how long. The answer key: one line for the weight that never changes place or size, only its words and its color.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { troubleTold } from '../../src/strength/buddy-ui.js';
import { loadSay } from '../../src/strength/live-ui.js';

const s = (load, weight) => ({ ex: 'x', name: 'X', load, weight, reps: 10 });
const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const sheet = read('lift-phone-rest.css').replace(/\/\*[\s\S]*?\*\//g, '');

test('What do I get? The weight that is new says "Get", the one still in his hands says "Same"', () => {
  assert.deepEqual(loadSay(s('each', 20), s('each', 15)), { say: 'Get two 15s', fresh: true });
  assert.deepEqual(loadSay(s('each', 15), s('each', 15)), { say: 'Same two 15s', fresh: false }, 'never "15s" by itself: beside a clock it reads as seconds');
  assert.deepEqual(loadSay(s('each', 20), s('one', 12.5)), { say: 'Get one 12.5', fresh: true });
  assert.deepEqual(loadSay(s('one', 25), s('one', 25)), { say: 'Same 25 lb', fresh: false });
  assert.deepEqual(loadSay(s('each', 15), s('one', 15)), { say: 'Just one 15', fresh: true }, 'one of the two he has goes back');
  assert.deepEqual(loadSay(s('one', 15), s('each', 15)), { say: 'Get two 15s', fresh: true });
  assert.deepEqual(loadSay(null, s('each', 8)), { say: 'Get two 8s', fresh: true });
});
test('Nothing to lift, a bar, plates and a band each say what they are', () => {
  assert.deepEqual(loadSay(s('each', 15), s('body', 0)), { say: 'No weight', fresh: false }, 'nothing to fetch');
  assert.deepEqual(loadSay(s('body', 0), s('ez', 40)), { say: 'Get 40 lb bar', fresh: true });
  assert.deepEqual(loadSay(s('ez', 40), s('ez', 40)), { say: 'Same 40 lb bar', fresh: false });
  assert.deepEqual(loadSay(s('body', 0), s('plates', 10)), { say: 'Get 10 lb plate', fresh: true });
  assert.match(loadSay(s('body', 0), s('band', 0)).say, /^Get .*band$/);
});
test('The weight has one place and one size: nothing in the sheet moves it or resizes it for a moment of its own', () => {
  const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) => /st-load-say/.test(sel));
  assert.equal(rules.filter(([, , body]) => /grid-area|font|margin|translate/.test(body)).length, 1, 'one rule says where it stands and how large');
  assert.ok(rules.some(([, sel, body]) => /data-fresh="true"/.test(sel) && /^\s*color:[^;]+;?\s*$/.test(body)), 'new or not is a color, nothing else');
});
test('Only a phone held upright: a laptop, a TV and a phone on its side never see this sheet', () => {
  assert.equal(sheet.replace(/@media \(orientation: portrait\) and \(max-width: 599px\) \{[\s\S]*\}\s*$/, '').trim(), '');
});
test('Why does it not hear me? Said for nine seconds once a workout, for each thing that is wrong, and no later rest opens with it again', () => {
  const seen = new Map(), at = (what, sec, sight = true) => troubleTold(seen, what, sight, 1000 * sec);
  assert.equal(at('blocked', 0, false), false); assert.equal(at('blocked', 60), false, 'the clock starts when a set or a rest is there to say it in');
  assert.equal(at('blocked', 68), false); assert.equal(at('blocked', 69), true); assert.equal(at('blocked', 300), true, 'the next rest: the microphone itself says it');
  assert.equal(at('listening', 301), false); assert.equal(at('offline', 302), false, 'something else is wrong: that is new'); assert.equal(at('offline', 311), true);
  const strip = read('lift-strip.css'); assert.match(strip, /\[data-told="true"\] > \.st-buddy-text \{ visibility: hidden; \}/); assert.doesNotMatch(strip, /animation/, 'an animation began again in every rest');
});
test('Back and End workout stand behind one button that says so, and voice has both', () => {
  const html = read('strength.html');
  assert.match(html, /<button id="ways"[^>]*aria-label="Back, or end the workout"[^>]*aria-expanded="false"/);
  const words = read('src/strength/heard.js') + read('src/strength/plain-talk.js') + read('src/strength/buddy-commands.js') + read('src/strength/buddy-words.js');
  assert.match(words, /back/); assert.match(words, /end (the |my )?workout|end workout/i);
});
