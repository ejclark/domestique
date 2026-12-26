/** What one version had and the next lacks (tools/gone): a loss is found, a reworded line is told apart, and the same page twice says nothing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, midway, moved, report } from '../tools/gone/compare.mjs';
import { strings } from '../tools/gone/words.mjs';

const door = (way, words, press, says = []) => ({ way, words, press: press.map((name) => ({ kind: 'button', name })), pictures: [], says });
const met = (places, rows = []) => ({ doors: [{ who: 'new', places }], walks: [{ name: 'phone', rows }] });
const OLD = met([door([], ['Bench press · 3 sets, 20 lb', '[Start]'], ['Start', 'Body map']), door(['Start'], ['Feet flat. Elbows in.'], ['Done'], ['Rest 90. Bench press next.'])]);

test('the same page met twice has lost nothing, and another weight is no loss', () => {
  const again = structuredClone(OLD);
  again.doors[0].places[0].words[0] = 'Bench press · 3 sets, 25 lb';
  const r = compare(OLD, again);
  assert.deepEqual([r.gone, r.reworded, r.farther], [[], [], []]);
});

test('a button, a line on the screen and a line said out loud are each missed, with where they were', () => {
  const now = met([door([], ['Bench press · 3 sets, 20 lb'], ['Start']), door(['Start'], ['Feet flat.'], ['Done'], ['Rest 90.'])]);
  assert.deepEqual(compare(OLD, now).gone.map((g) => `${g.kind}: ${g.text} (${g.taps})`), ['button: Body map (0)', 'words: Elbows in. (1)', 'says: Bench press next. (1)']);
});

test('a button that is only a word now is gone as a button; a line said nearly the same is reworded', () => {
  const now = met([door([], ['Bench press · 3 sets, 20 lb', 'Body map'], ['Start']), door(['Start'], ['Feet flat. Keep elbows in.'], ['Done'], ['Rest 90. Bench press next.'])]);
  const r = compare(OLD, now);
  assert.deepEqual(r.gone.map((g) => g.text), ['Body map']);
  assert.deepEqual(r.reworded.map((g) => [g.text, g.like]), [['Elbows in.', 'Keep elbows in.']]);
});

test('still there but more taps away is said, and so is a line that left the moment it was needed at', () => {
  const now = structuredClone(OLD);
  now.doors[0].places[0].press.pop();
  now.doors[0].places.push(door(['Settings'], [], ['Body map']));
  assert.deepEqual(compare(OLD, now).farther.map((f) => [f.text, f.taps, f.now]), [['Body map', 0, 1]]);
  const at = (shows) => met([], [{ s: 1, who: 'SCREEN', shows, gone: [] }, { s: 2, who: 'PICTURE', why: 'the set' }, { s: 3, who: 'SCREEN', shows: ['20 lb each hand'], gone: [] }]);
  assert.deepEqual(moved(at(['20 lb each hand', 'Set 1 of 3']), at(['Set 1 of 3'])), [{ moment: 'phone: the set', text: '20 lb each hand' }]);
});

test('a loss somebody wrote a line for is not asked about again; one behind a door nobody opened is not called lost', () => {
  const now = met([door([], ['Bench press · 3 sets, 20 lb'], ['Start']), door(['Start'], ['Feet flat. Elbows in.'], ['Done'], ['Rest 90. Bench press next.'])]);
  assert.match(report(OLD, now), /^1 lost for sure/);
  assert.match(report(OLD, now, ['- Body map: it has its own page now']), /^0 lost for sure.* 1 said to be meant/);
  const shut = met([OLD.doors[0].places[0]]);
  assert.deepEqual([compare(OLD, shut).gone, compare(OLD, shut).unopened.length], [[], 5]);
});

test('the code is read without running it: comments and regexes are no words, a gap in a line is kept', () => {
  assert.deepEqual(strings("const a = /it's/; // don't\nsay(`Rest ${n > 1 ? 'a while' : ''} now`, \"Go on\"); const b = x / 2; const c = 'the end';"), ['a while', '', 'Rest … now', 'Go on', 'the end']);
});

test('a note that only a screen reader still gets is gone from the screen', () => {
  const drew = structuredClone(OLD), now = structuredClone(OLD);
  drew.doors[0].places[1].drawn = ['Wrist over elbow'];
  now.doors[0].places[1].pictures = ['2, Bottom. Wrist over elbow. Back flat.'];
  assert.deepEqual(compare(drew, now).gone.map((g) => `${g.kind}: ${g.text}`), ['drawn: Wrist over elbow']);
});

test('Q: "What did this join take out of my rest?" Two of three short steps, still in the app, stand first in the report', () => {
  const at = (rest) => met([door([], ['Shoulder blades back and down', 'Elbows halfway out', 'Finish over your shoulders', 'Start now, done by 3:34'], [])], [
    { s: 0, who: 'SCREEN', shows: ['Bench press', 'Tap to begin'], gone: [] }, { s: 0, who: 'PICTURE', what: '01.png', why: 'the page as it opens' },
    { s: 60, who: 'SCREEN', shows: ['Done by 3:34', ...rest], gone: [{ line: 'Bench press' }, { line: 'Tap to begin' }] }, { s: 60, who: 'PICTURE', what: '02.png', why: 'the rest' }]);
  const three = at(['Shoulder blades back and down', 'Elbows halfway out', 'Finish over your shoulders']);
  const one = at(['Elbows halfway out']);
  assert.deepEqual(midway(three, one).map((m) => m.text), ['Shoulder blades back and down', 'Finish over your shoulders']);
  assert.deepEqual(midway(three, three), []);
  const text = report(three, one);
  assert.ok(text.indexOf('READ THESE FIRST') > 0 && text.indexOf('READ THESE FIRST') < 260, 'on top');
  assert.doesNotMatch(report(three, one, ['Shoulder blades back and down: the camera shows it', 'Finish over your shoulders: said out loud']), /READ THESE FIRST/, 'a line for each says it was meant');
});
