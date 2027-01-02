/**
 * How soon the lifting coach acts on an order, and that it never acts on half of one. The looks are real Chrome's, of made-up lines read by a computer
 * voice (tools/mic/run.mts, Jan 1), played through the real listener and the real coach on a made-up clock (tools/rehearse/order-lag.mts).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { play, type Case } from '../../tools/rehearse/order-lag.mts';
import { Listener, SETTLE_MS, STILL_MS, SURE_MS } from '../../src/talk-listen.ts';
import { CLOSED_MS, nothingFollows } from '../../src/strength/whole-order.ts';
import { gym } from '../strength/buddy-gym.ts';

const CASES: Case[] = JSON.parse(readFileSync(new URL('../fixtures/orders-chrome.json', import.meta.url), 'utf8'));
const of = (said: string) => CASES.find((c) => c.said === said);

test('Q: I give an order. Is it done, and answered, within a second of my last word?', async () => {
  const late = [];
  for (const said of ['make it fifteen', 'go back', "what's next", 'skip this lift', 'pause']) {
    const r = await play(of(said));
    if (!(r.ms <= 1000) || r.spokeMs !== r.ms) late.push(`${said}: ${r.ms}, answered ${r.spokeMs}`); // 1056 to 1186, and the answer up to 0.25 s later, before
  }
  assert.deepEqual(late, []);
});

test('Q: I stop for breath inside an order, or say something that only begins like one. Does it wait for the rest?', async () => {
  for (const [said, next, did] of [['make it ... fifteen', 15, 'make it 15'], ['go back ... to twenty', 25, 'go back to 20'], ['no ... make it thirty', 30, 'no make it 30'], ['stop ... counting', 25, 'stop counting'], ['ready ... when you are', 25, 'ready when you are'], ["what's next in the kitchen", 25, "what's next in the kitchen"], ['carry on my friend', 25, 'carry on my friend'], ['too heavy for the little one to carry', 25, 'too heavy for my little one to carry']] as const) {
    const r = await play(of(said));
    assert.equal(r.did.length, 1, `${said}: ${r.did.join(' | ')}`);
    assert.equal(r.did[0].replace(/^\w+: /, ''), did);
    assert.equal(r.next, next, said);
  }
});

/** When a line goes on, by how it was finished. */
function goesOn(text: string, confidence: number, ends: number|null, stood = 0) {
  let t = 0, rec, timers = [];
  const got = [];
  const l = new Listener({ Recognition: class { constructor() { rec = this; } start() {} abort() {} }, onState() {}, onHeard: () => got.push(t), ends: () => ends, now: () => t, setTimer: (fn, ms) => { const h = { fn, at: t + ms }; timers.push(h); return h; }, clearTimer: (h) => { timers = timers.filter((x) => x !== h); } });
  const run = (to) => { for (let n; (n = timers.filter((x) => x.at <= to).sort((a, b) => a.at - b.at)[0]);) { timers = timers.filter((x) => x !== n); t = n.at; n.fn(); } t = to; };
  const say = (isFinal) => rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence }], { isFinal })] });
  l.start();
  if (stood) { say(false); run(stood); }
  say(true);
  run(3000);
  return got[0] - stood;
}

test('an order the browser is sure of goes at once; talk, and a phone that is never sure, wait as they did', () => {
  assert.equal(goesOn('make it 15', 0.9, STILL_MS), 0);
  assert.equal(goesOn('the bench is cold', 0.9, null), SURE_MS);
  assert.equal(goesOn('make it', 0, STILL_MS), SETTLE_MS, 'Android writes each growing copy as finished');
  assert.equal(goesOn('undo', 0, CLOSED_MS), CLOSED_MS);
  assert.equal(goesOn('undo', 0, CLOSED_MS, 300), CLOSED_MS - 300, 'it has stood for a while already');
});

test('only words that nothing can follow are taken before the browser is done', async () => {
  for (const line of ['undo', 'undo that', 'end workout', 'finish the workout', 'skip this lift', 'say that again please']) assert.ok(nothingFollows(line), line);
  for (const line of ['skip', 'stop', 'go back', 'make it 20', 'I got', 'two', 'yes', 'no', "what's next", 'too heavy', 'carry on', 'pause', 'end', 'undo the']) assert.ok(!nothingFollows(line), line);
});

test('nothing is taken sooner in the middle of a story, under the coach\'s own voice, or with others talking', async () => {
  const g = gym({ key: null });
  await g.wait(20); await g.say('ready'); await g.wait(45); await g.say('done'); await g.wait(14);
  const { b } = g;
  assert.equal(b.endsAfter('undo'), CLOSED_MS);
  assert.equal(b.endsAfter('make it 15'), STILL_MS);
  assert.equal(b.endsAfter('the bench is cold'), null);
  b.add('so the other day');
  assert.equal(b.endsAfter('undo'), null, 'a story');
  b.turn = null;
  g.voice.say('Say undo to take it back.');
  assert.equal(b.endsAfter('undo'), null, 'its own line');
  g.voice.cut();
  Object.assign(b, { room: true, busy: () => true });
  assert.equal(b.endsAfter('undo'), null, 'others');
});
