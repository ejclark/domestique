/** The gentle move of a rest, on the page: when it comes, what stands there, and out of it by a word or a tap, with the next set on time. Voice, recogniser and clock are stand-ins, as in still-page.test.ts. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { CLAUDE_KEY } from '../../src/talk-claude.ts';
import { KEY } from '../../src/strength/store.ts';
import { BUDDY_LOG, reportText } from '../../src/strength/buddy-log.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const said = [];
let current = null;
globalThis.speechSynthesis = madeUp({
  speaking: false, pending: false, getVoices: () => [], resume() {},
  speak(u: Spoken) { said.push(u.text); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
  cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
});
globalThis.SpeechSynthesisUtterance = madeUp(class {
declare text: any; constructor(t) { this.text = t; } });
const recs = [];
globalThis.SpeechRecognition = class extends EventTarget { declare onend: () => void; declare onstart: () => void;
  declare aborted: boolean;
  constructor() { super(); recs.push(this); }
  start() { this.onstart?.(); }
  abort() { this.aborted = true; this.onend?.(); }
};
const asked = [];
globalThis.fetch = madeUp(async (url, o: { body: string, headers: Record<string, string> }) => {
  if (!String(url).includes('anthropic')) return { ok: false };
  asked.push({ url, headers: o.headers, body: JSON.parse(o.body) });
  return { ok: true, json: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 800, output_tokens: 40 }, content: [{ type: 'text', text: JSON.stringify({ say: 'Two left is the plan.', sets: [{ n: 3, reps: null, left: 2 }], weight: 'same', act: 'none', feedback: false }) }] }) };
});
storage.set(CLAUDE_KEY, 'sk-ant-made-up');
storage.set(KEY, JSON.stringify({ usual: { at: 0, weights: {} }, days: 4, ease: false, superset: true })); // asked before: they didn't know
globalThis.location = madeUp({ pathname: '/strength.html', search: '?look=u4a', hash: '', href: 'http://localhost/strength.html?look=u4a' });
declare const setTimeout: Window['setTimeout']; // the page's own answers a number
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 250); // he moves, as on a phone: a page that stands still counts no reps in a rest
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.ts');

const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const micro = () => new Promise((ok) => setImmediate(ok));
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await micro(); } };
const emit = (words, isFinal) => {
  const r = recs.at(-1);
  const e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
  r.onresult?.(e);
  r.dispatchEvent(e);
};
const say = async (words) => { emit(words, false); await advance(500); emit(words, true); await advance(1000); };


const screen = () => $('live').dataset.screen;
const moving = () => $('live').dataset.move === 'true';
const untilSet = async () => { for (let k = 0; k < 90 && screen() !== 'set'; k += 1) { await advance(2000); if (k % 8 === 7) await say('ready'); } assert.equal(screen(), 'set'); };
/** One set, done as the plan has it; then up to `sec` of the rest, or until a move is on. @returns the move's line, or '' */
const setThenRest = async (sec): Promise<string> => {
  for (let k = 0; k < 60 && screen() === 'set' && $('live').dataset.count !== 'finished'; k += 1) await advance(3000);
  await advance(3000);
  for (let k = 0; k < 4 && screen() === 'set'; k += 1) await say('done');
  for (let t = 0; t < sec && screen() === 'rest'; t += 1) { await advance(1000); if (moving()) return text('foot'); }
  return '';
};
const seen = [];

test('Q: bench and rows: which rests have a move, and does it say what to do in one line?', async () => {
  $('start').click();
  await advance(7000);
  await say('no');
  await advance(5000);
  let skipped = 0;
  for (let n = 0; n < 24 && skipped < 1; n += 1) {
    await untilSet();
    const line = await setThenRest(110);
    if (!line) continue;
    seen.push(line);
    assert.equal(text('exercise'), 'Hip hold');
    assert.match(line, /Left knee down\. Tuck your hips under/);
    assert.equal(text('more'), 'Skip this move');
    assert.deepEqual([$('shown').hidden, text('shown')], [true, ''], 'the lift he showed before it counts on beside a hold (Dec 31: "Rep 3")');
    await advance(2500);
    assert.match(said.join(' '), /Left knee down.*Say “skip” to pass/);
    assert.notEqual(text('clock'), '', 'the rest still counts down');
    const before = text('clock');
    await say('skip');
    await advance(500);
    assert.ok(!moving(), 'skip ends the move');
    assert.equal(screen(), 'rest', `and not the rest (${before})`);
    assert.equal(text('more'), 'Wait');
    skipped += 1;
  }
  assert.equal(skipped, 1);
});

test('Q: I skip the second too, by tap. Is that the end of them today?', async () => {
  let line = '';
  for (let n = 0; n < 12 && !line; n += 1) { await untilSet(); line = await setThenRest(110); }
  assert.match(line, /Right knee down/);
  $('more').click();
  await advance(3000);
  assert.ok(!moving());
  assert.match(said.join(' '), /no more of those today/);
  for (let n = 0; n < 6; n += 1) { await untilSet(); assert.equal(await setThenRest(60), ''); }
});

test('Q: which moves did they do, and was the set after them whole? The report says it', () => {
  const [w] = JSON.parse(storage.get(BUDDY_LOG)).slice(-1);
  assert.deepEqual(w.gentle.moves.map((m) => [m.move, m.did]), [['Hip hold, left', 'skipped'], ['Hip hold, right', 'skipped']]);
  assert.ok(w.gentle.moves.every((m) => m.after && m.next && m.nextShort === false));
  assert.match(reportText([w], { build: 'x', now: 1 }), /### warm-up and moves\n\{"moves":\[\{"move":"Hip hold, left"/);
});
