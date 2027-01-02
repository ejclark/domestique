/**
 * The rest before a new lift, as a lifter read it cold: an old line from the set just finished was the biggest thing on the
 * screen, the question was up twice, the clock stood at 0:09 and seemed broken, and nobody could tell what a button did or
 * how to say it. A made-up lifter on the easy day, the page's own wiring, a stand-in microphone and voice.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, html } from '../strength/page-dom.ts';
import { mainLesson } from '../../src/strength/lesson/index.ts';
import { stepsOf } from '../../src/strength/teach.ts';
import { parseHeard } from '../../src/strength/heard.ts';
import { heldWord, waitLine } from '../../src/strength/buddy-ui.ts';
import { madeUp } from '../../tools/types/made-up.mts';

let current = null;
globalThis.speechSynthesis = madeUp({
  speaking: false, pending: false, getVoices: () => [], resume() {},
  speak(u: Spoken) { current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
  cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
});
globalThis.SpeechSynthesisUtterance = madeUp(class {
declare text: any; constructor(t) { this.text = t; } });
const recs = [];
globalThis.SpeechRecognition = class extends EventTarget { declare onend: () => void; declare onstart: () => void;
  constructor() { super(); recs.push(this); }
  start() { this.onstart?.(); }
  abort() { this.onend?.(); }
};
globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.ts');

const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
const say = async (words) => {
  for (const isFinal of [false, true]) {
    const e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
    recs.at(-1).onresult?.(e);
    recs.at(-1).dispatchEvent(e);
    await advance(750);
  }
};
const NEXT = 'Dumbbell bench press';
const SHORT = 'Bench press'; // on the rest screen, on one line

test('Q: "What do I do now?" Before a new lift the screen has that lift, its weight and its pictures; what was said in the set just done is gone', async () => {
  $('week').children.find((b) => /Easy day/.test(b.textContent)).click();
  $('start').click();
  await advance(16000);
  for (let n = 0; n < 4 && $('live').dataset.screen !== 'set'; n++) { await say('ready'); await advance(8000); } // the coach may have its questions first; what hurts it asks twice
  for (let set = 1; set <= 3; set++) {
    await advance(20000);
    if (set === 3) await say('what weight');
    await advance(4000);
    if (set === 3) assert.match(document.getElementById('buddy-words').textContent, /squat/i, 'it answered, in the set');
    $('done').click();
    await advance(1000);
    if (set < 3) { $('skip').click(); await advance(1000); }
  }
  assert.match(text('next'), new RegExp(`^New lift: ${SHORT}`));
  assert.match(text('next'), /10 reps × \d+(\.\d+)? lb each hand/);
  assert.equal($('stage').hidden, false, 'the lift that is coming, from the first second');
  const under = () => text('next'), first = under();
  const { right, why } = mainLesson('db-bench'); // the figure stands still in this page: a mistake is never shown as a still
  const listed = () => [...$('steps').children].map((li) => li.textContent);
  const seen = [];
  for (let n = 0; n < 60 && $('live').dataset.lesson === 'true'; n++) { const line = $('steps').hidden ? '' : text('steps'); if (line && seen.at(-1) !== line) seen.push(line); await advance(1000); }
  assert.deepEqual(seen, [right, why], 'its lesson, one line at a time while the one figure shows it, once (ADR 0089)');
  assert.equal(under(), first, 'what stands under the weight is there from the first second: a line that comes later reads as a new screen, and pushes the bench down');
  assert.deepEqual(listed(), [...stepsOf('db-bench'), 'Avoid: elbows too wide'], 'then clean reps, and its three short steps to read, to the end of the rest');
  assert.equal([...$('steps').children].some((li) => li.dataset.on === 'true'), false, 'none of them lit');
  assert.equal($('steps').dataset.list, 'true', 'all three up at once');
  assert.equal($('foot').dataset.aside, 'true', 'and they have the foot of the screen to themselves: the line there is for a phone on its side, which has no room for them');
  assert.match($('next').children.find((n) => n.className === 'st-hold').textContent, /Palms face your feet/, 'how to hold them, under the weight they pick up');
  assert.ok(Number(text('clock').split(':')[1]) > 10 || text('clock').startsWith('1'), 'with rest to spare');
  assert.equal($('talk').hidden, true, 'the squat is over, and so is what was said about it');
});

test('Q: "Do I have to answer that?" No: a set nobody speaks about is taken as planned; the question opens on a tap or a word, whole, with no weight to change on a lift that has none', async () => {
  assert.equal($('ask').hidden, true, 'nothing waits for them');
  assert.equal($('live').dataset.options, 'false', 'what is seldom wanted is folded');
  await say('fix last set');
  assert.equal($('ask').hidden, false);
  assert.equal(text('question'), 'How many more could you have done?');
  assert.equal($('fix-weight').hidden, true);
  assert.match(html, /Last set<\/b> <span class="st-you">you did<[^]*id="log-reps"[^>]*><\/b><span class="st-u">reps</);
  assert.equal($('set-was').hidden, true, 'once');
  assert.equal(text('options'), 'Done', 'what is put right is kept: nothing to throw away');
  await say('done');
  assert.deepEqual([$('ask').hidden, $('set-was').hidden, text('options')], [true, false, 'Options'], 'and the button can be said');
  assert.match(text('set-was'), /^Last setSquat\d+\? reps/, 'the bench press comes next, so it says whose numbers these are; it was over in half its time and nobody said how many');
  await say('fix last set');
});

test('Q: "Did it freeze?" While it waits for them there is no number, one thing to say, and the finished set is out of the way', async () => {
  for (let t = 0; t < 200 && !/ready/.test(text('clock')); t++) {
    if (text('clock') === '0:05') break;
    await advance(1000);
  }
  assert.equal(text('clock'), 'Say “ready”');
  await advance(70000); // long enough for the coach to say it out loud as well
  assert.equal(text('clock'), 'Say “ready”', 'for as long as it takes');
  assert.equal($('live').dataset.held, 'true');
  assert.equal($('ask').hidden, true, 'their hands are on the next lift');
  assert.equal($('wait').hidden, true, 'said once');
  assert.equal($('talk').hidden, true);
  assert.equal(text('skip'), "I'm ready", 'and the same thing by tap');
  await say('ready');
  assert.equal(text('exercise'), NEXT);
  await advance(20000);
  $('done').click(); // the warm-up
  await advance(1000);
  assert.match(text('next'), /^Same lift: /);
  assert.equal($('ask').hidden, true, 'nobody answered about the squat, and it is not asked again two sets later');
  assert.equal($('set-was').hidden, true);
});

test('a clock that stands still never shows a number, whatever it stands still for', () => {
  for (const v of [{ waiting: true, gate: true }, { waiting: true, gate: false }]) assert.match(heldWord(v), /^\D+$/);
  assert.equal(heldWord({ waiting: false, gate: true }), '');
  assert.equal(waitLine({ gate: true, waiting: true }), '', 'the clock\'s place says it');
});

test('Q: "How do I say that?" What a workout\'s button says is what you can say', () => {
  const live = html.slice(html.indexOf('id="live"')).split('</section>')[0];
  const written = [...live.matchAll(/<button (?![^>]*(?:data-adj|class="st-said"))[^>]*>([^<]+)<\/button>/g)].map((m) => m[1]);
  assert.ok(written.length >= 8, String(written));
  const drawn = ["I'm ready", 'Undo skip', 'Close', 'Done', 'Tell me more', 'Start now', 'Count my reps', 'Shorter rests', 'Keep going'];
  for (const label of [...written, ...drawn]) assert.ok(parseHeard(label), `nothing happens on "${label}"`);
});
