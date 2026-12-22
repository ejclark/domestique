/**
 * The ride's few questions (ADR 0054). Eric, Dec 22: "you can detect hey my heart rate's high so you're going to ask me a
 * question and then gauge my ability to respond". The rider's questions: "will it leave me alone when I'm working or
 * catching my breath, can I shut it up, and does it learn something real?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quiz, PLACE, ASKS, ON_TRAINER, ON_ROAD, NO_MORE, DROP_BPM } from '../../src/quiz.js';
import { timeSaid, effortSaid, placeSaid, endsQuiz, isSkip, gradeTime, timeChoices } from '../../src/quiz-words.js';
import { quizLines, restFall } from '../../src/quiz-lines.js';
import { Talk } from '../../src/talk-session.js';
import { TalkLog, reportText } from '../../src/talk-log.js';
import { cannedFor } from '../../src/talk-canned.js';
import { talkFacts, understand } from '../../src/talk.js';
import { FIRST, CHEERS } from '../../src/talk-starter.js';
import { finishModel, finishHtml } from '../../src/finish.js';
import { Director, speechMs } from '../../src/director.js';
import { Plan, PLANS, bandOf } from '../../src/plan.js';
import { Reserve } from '../../src/zones.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
const MIN = 60000;

/**
 * A made-up ride: the real workout, a heart that follows it, the page's loop, and a rider who answers.
 * reply(text, r) is called as each question ends; what it returns is said, or tapped with { tap }.
 */
function ride({ plan = 'threshold', reply = () => null, watts = null, storage = store(), quiz = true, cue = null, hot = () => null } = {}) {
  let t = 1e9; const t0 = t; let timers = []; let hr = 95;
  const p = PLANS[plan].steps.length ? new Plan(PLANS[plan].steps) : null;
  const spoken = []; const calls = []; const trace = []; const shows = []; const said = [];
  const log = new TalkLog({ storage, now: () => t }); log.begin('ride', { build: 'test', openMic: true });
  const r = { spoken, calls, trace, shows, said, storage, log, paused: false, plan: p, elapsed: 0, watts: 100 };
  const director = new Director({ speak: (text) => spoken.push({ at: t - t0, text, part: p?.current()?.kind, rep: p?.current()?.rep, left: p?.left() }), chime: () => {}, now: () => t });
  const facts = () => {
    const step = p && !p.done ? p.current() : null;
    return talkFacts({ live: { watts: r.watts, hr: Math.round(hr), rpm: 88 }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: r.elapsed, avgWatts: null }, coach: { mode: 'power', low: 100, high: 400, hot: hot(r) }, plan: p && !p.done ? p : null, paused: r.paused, step });
  };
  const talk = new Talk({ director, facts, storage, getKey: () => 'k', now: () => t, ask: async (k, q) => { calls.push(q); return { text: 'SKIP', usage: {} }; }, trace: (type, d) => { trace.push([type, d]); log.add(type, d); }, show: (...a) => shows.push(a), setTimer: (fn, ms) => timers.push([t + ms, fn]), clearTimer: () => {} });
  Object.assign(r, { talk, director, now: () => t });
  talk.start({ quiz });
  r.of = (type) => trace.filter(([k]) => k === type).map(([, d]) => d);
  r.asked = () => spoken.filter((s) => s.text === PLACE || Object.values(ASKS).includes(s.text));
  r.go = async (min) => {
    for (const end = t + min * MIN; t < end;) {
      t += 1000;
      const due = timers.filter(([at]) => at <= t); timers = timers.filter(([at]) => at > t); due.forEach(([, fn]) => fn());
      if (!r.paused) { r.elapsed += 1000; p?.tick(1000, true); }
      const step = p && !p.done ? p.current() : null;
      r.watts = watts ? watts(r.elapsed) : step ? bandOf(step, 'power', 200).reduce((a, b) => a + b) / 2 : 100;
      hr += (70 + r.watts * 0.5 - hr) / 60;
      cue?.(r);
      talk.watch();
      if (((t - t0) / 1000) % 2 === 0) await talk.tick();
      const o = talk.quiz.open;
      if (o && o.ended === null && t >= o.until) {
        talk.quiz.voiceEnded(o.until);
        const a = reply(o.text, r);
        if (a) said.push([t + (a.after ?? 1500), a]);
      }
      for (const s of said.filter(([at]) => at <= t)) {
        said.splice(said.indexOf(s), 1);
        const a = s[1];
        if (a.tap) await talk.tapped(typeof a.tap === 'function' ? a.tap(talk.quiz.open) : a.tap);
        else for (const line of [a.say ?? a].flat()) { talk.words(line); await talk.heard(line, 0.9); }
      }
    }
    return r;
  };
  return r;
}
const onTrainer = (rest = {}) => (text) => (text === PLACE ? 'the trainer' : rest[text] ?? null);
const all = onTrainer({ [ASKS.left]: 'about three minutes', [ASKS.effort]: 'seven', [ASKS.open]: 'my legs are burning' });

test('about five questions in a whole workout: two fresh, the same two in the hard parts, one in a rest', async () => {
  const r = await ride({ reply: all }).go(52);
  const q = r.asked().slice(1);
  assert.deepEqual(q.map((s) => [s.text, s.part, s.rep]), [
    [ASKS.left, 'warmup', undefined], [ASKS.effort, 'warmup', undefined], [ASKS.left, 'work', 1], [ASKS.open, 'rest', 1], [ASKS.effort, 'work', 3]]);
  assert.equal(r.asked()[0].text, PLACE); assert.equal(r.calls.length, 0, 'free: nothing goes to Claude');
  assert.deepEqual(r.of('question').map((x) => x.result), Array(6).fill('answered'));
});

test('nothing on the road, nothing when he does not say, nothing in a practice ride', async () => {
  const road = await ride({ reply: (q) => (q === PLACE ? 'out on the road' : 'seven') }).go(52);
  assert.equal(road.asked().length, 1); assert.ok(road.spoken.some((s) => s.text === ON_ROAD));
  assert.equal(road.spoken.filter((s) => s.text.endsWith('?')).length, 1, 'and none of the coach\'s other questions either');
  const silent = await ride().go(52); assert.deepEqual(silent.asked().map((s) => s.text), [PLACE, PLACE], 'twice at most');
  const demo = await ride({ quiz: false, reply: all }).go(20); assert.equal(demo.asked().length, 0); assert.ok(demo.spoken.some((s) => s.text === FIRST));
  assert.equal(placeSaid('flat road here'), null); assert.equal(placeSaid("we're on a flat road"), null); assert.equal(placeSaid('not on the trainer'), null);
  for (const [t, v] of [['Trainer', 'trainer'], ["I'm on the trainer", 'trainer'], ['Road', 'road'], ['outside today', 'road'], ['the Peloton', 'trainer']]) assert.equal(placeSaid(t), v, t);
});

test('in a rest: a good way in, with heart rate already coming down, and every other rest stays silent, cheers and chat too', async () => {
  const r = await ride({ plan: 'vo2', reply: all }).go(47);
  const rests = r.of('rest'); assert.equal(rests.length, 4);
  assert.deepEqual(rests.map((x) => x.quiet), [false, true, false, true]);
  for (const x of rests.filter((y) => !y.quiet)) {
    assert.ok(x.askedAtSec >= 70, `asked ${x.askedAtSec} s into a 180 s rest`);
    const at = (s) => x.hr.filter(([k]) => k <= s).at(-1)[1]; assert.ok(at(0) - at(x.askedAtSec) >= DROP_BPM);
  }
  const quietRests = r.spoken.filter((s) => s.part === 'rest' && [2, 4].includes(s.rep)); assert.deepEqual(quietRests, []);
  assert.ok(!r.spoken.some((s) => CHEERS.includes(s.text) && s.rep <= 3), 'no cheers while questions are still to come');
  const next = await ride({ plan: 'vo2', reply: all, storage: r.storage }).go(47);
  assert.deepEqual(next.of('rest').map((x) => x.quiet), [true, false, true, false], 'the other way round next ride, so being tired is not mistaken for talking');
});

test('never over a cue: room before the halfway line, the last minute and the countdown; a cut question is not counted', async () => {
  for (const plan of ['vo2', 'threshold', 'sweetspot', 'tempo']) {
    const r = await ride({ plan, reply: all }).go(56);
    for (const s of r.asked().filter((x) => x.part === 'work')) {
      const ms = PLANS[plan].steps.find((x) => x.kind === 'work').sec * 1000;
      for (const due of [ms / 2, MIN, 10000]) assert.ok(s.left <= due || s.left - due >= 17000, `${plan}: ${s.text} at ${s.left}, a line is due at ${due}`);
      assert.ok(s.left >= 27000, `${plan} ${s.left}`);
    }
  }
  let cutAt = 0;
  const r = await ride({ reply: all, cue: (x) => { if (x.talk.quiz.open?.id === 'left' && !cutAt) { cutAt = x.now(); x.director.say('Interval 1 in 10 seconds.', 'step'); } } }).go(9);
  const q = r.of('question').map((x) => [x.id, x.result]);
  assert.deepEqual(q, [['place', 'answered'], ['left', 'cut'], ['left', 'answered'], ['effort', 'answered']]);
  const busy = ride({ reply: all }); await busy.go(1); busy.director.say('One long line that is still playing while a question is due, so it has to wait its turn.', 'step');
  const until = busy.director.until; await busy.go(1); assert.ok(busy.asked().slice(1).every((s) => s.at + 1e9 >= until));
});

test('no question near max heart rate, paused, or with a choice of the workout\'s on screen', () => {
  const q = new Quiz(); q.start(0);
  const f = { step: null, stepLeftMs: null, elapsedMs: 5000, watts: 100, hr: 100, maxHr: 190, paused: false, hot: null };
  assert.equal(q.next(f, 20000).text, PLACE);
  for (const no of [{ paused: true }, { hot: { kind: 'ease' } }, { choice: true }]) assert.equal(q.next({ ...f, ...no }, 20000), null);
});

test('silence ends the questions for that stretch, is written down once, and is not asked about again', async () => {
  const r = await ride({ reply: onTrainer() }).go(52);
  assert.deepEqual(r.of('question').map((x) => [x.id, x.part, x.result]), [['place', 'start', 'answered'], ['left', 'fresh', 'missed'], ['left', 'work', 'missed'], ['open', 'rest', 'missed'], ['effort', 'work', 'missed']]);
  assert.ok(!r.spoken.some((s) => /hear you|answer|try again/i.test(s.text)));
});

test('"skip" ends the questions for that stretch only', async () => {
  const r = await ride({ reply: (q, x) => (q === PLACE ? { tap: 'Trainer' } : x.plan.current().kind === 'warmup' ? 'skip' : 'about two minutes') }).go(18);
  assert.deepEqual(r.of('question').map((x) => [x.id, x.result]), [['place', 'answered'], ['left', 'skipped'], ['left', 'answered']], 'the rest of the warm-up is left alone, the next part is not');
});

test('"no more questions" is kept to, and said back', async () => {
  const r = ride({ reply: all }); await r.go(3); const n = r.asked().length;
  await r.talk.heard('okay no more questions please', 0.9); await r.go(45);
  assert.equal(r.asked().length, n); assert.ok(r.spoken.some((s) => s.text === NO_MORE)); assert.equal(r.spoken.filter((s) => s.at > 3 * MIN && s.text.endsWith('?')).length, 0);
  for (const t of ['no more questions', 'stop asking me questions', 'stop the questions', 'coach enough questions']) assert.ok(endsQuiz(t), t);
  for (const t of ['no questions asked', 'stop', 'any questions', 'I have a question', 'no more excuses']) assert.ok(!endsQuiz(t), t);
  assert.ok(isSkip('skip it')); assert.ok(!isSkip('skip the next hill'));
});

test('nothing hints at the answer or says whether it was right', async () => {
  const r = await ride({ reply: onTrainer({ [ASKS.left]: 'twenty minutes', [ASKS.effort]: 'nine' }) }).go(18);
  assert.equal(r.of('question').find((x) => x.id === 'left').right, false);
  for (const [text] of r.shows) assert.doesNotMatch(String(text), /right|wrong|correct|actually|off by/i);
  for (const s of r.spoken) assert.doesNotMatch(s.text, /right|wrong|correct|actually/i);
  assert.ok(r.shows.some(([t]) => t === 'Got it: 9 out of 10.'));
  for (const q of Object.values(ASKS)) { assert.ok(speechMs(q) < 4000, q); assert.equal(understand(q.replace('?', '')) === 'unwell', false); }
});

test('a tap: the true time is one of three, in no fixed place, and is graded by the clock at the tap', async () => {
  const r = await ride({ reply: (q) => (q === PLACE ? { tap: 'Trainer' } : { after: 2000, tap: (o) => (o.id === 'left' ? o.answers.reduce((a, b) => (Math.abs(a.ms - o.clock) < Math.abs(b.ms - o.clock) ? a : b)).text : o.answers.at(-1).text) }) }).go(18);
  const left = r.of('question').filter((x) => x.id === 'left'); assert.ok(left.length >= 2 && left.every((x) => x.right && x.by === 'tap' && x.firstSec === null), JSON.stringify(left));
  for (const s of r.shows.filter(([, , o]) => o?.answers && o.opens)) assert.ok(s[2].answers.length <= 5 && s[2].answers.every((a) => a.length <= 8), String(s[2].answers));
  const places = [0, 1, 2].map((k) => timeChoices(168000, k).findIndex((c) => c.text === '3 min')); assert.deepEqual(places, [0, 1, 2]);
  for (let ms = 28000; ms < 90 * MIN; ms += 7000) for (const k of [0, 1, 2]) { const c = timeChoices(ms, k); assert.equal(new Set(c.map((x) => x.text)).size, 3, `${ms} ${k}`); }
  assert.deepEqual(cannedFor(PLACE), ['Trainer', 'Road', 'Not now']);
});

test('answers are read as a recogniser writes them, and an instructor\'s numbers are left alone', () => {
  const time = { 'about two minutes': 120, '2:48': 168, 'two forty five': 165, 'two and a half minutes': 150, 'a minute and a half': 90, 'half a minute': 30, 'ninety seconds': 90, 'two minutes twenty': 140, '1 hour 2 minutes': 3720, 'an hour and a half': 5400, three: 180, 'seventy seconds': 70 };
  for (const [t, s] of Object.entries(time)) assert.equal(timeSaid(t)?.ms[0], s * 1000, t);
  for (const t of ['200 watts', 'no idea', 'keep that cadence at 90']) assert.equal(timeSaid(t), null, t);
  for (const [t, v] of Object.entries({ 7: 7, seven: 7, '7/10': 7, 'seven out of ten': 7, 'a seven or eight': 7.5, 'eight point five': 8.5, ate: 8, "I'd say about a six": 6 })) assert.equal(effortSaid(t), v, t);
  for (const t of ['ten more seconds', '3 more', 'eleven', 'zone 4', 'cadence 90', 'give me 5 percent']) assert.equal(effortSaid(t), null, t);
  assert.deepEqual(gradeTime(timeSaid('three minutes'), 168000, 160000), { offMs: 12000, right: true });
  assert.equal(gradeTime(timeSaid('2:20'), 168000, 160000).right, false); assert.equal(gradeTime(timeSaid('2:40'), 168000, 158000).right, true);
  assert.equal(gradeTime(timeSaid('thirty'), 31000, 28000).right, true, 'a bare number may be seconds');
});

test('the report holds what tuning a simulated rider needs: the moment, the answer, how soon and how broken up', async () => {
  const r = ride({ reply: (q) => (q === PLACE ? 'trainer' : q === ASKS.left ? { say: ['um the', 'two', 'about three minutes'] } : 'seven') }); await r.go(17); r.talk.stop();
  const q = r.of('question').find((x) => x.id === 'left' && x.part === 'work');
  assert.equal(q.result, 'answered'); assert.equal(q.by, 'voice'); assert.equal(q.pieces, 2, 'the filler alone is no answer, "two" may be');
  for (const k of ['watts', 'pct', 'hr', 'hrPct', 'inStepSec', 'leftSec', 'rideSec', 'truthSec', 'offSec', 'firstSec', 'doneSec', 'words']) assert.ok(Number.isFinite(q[k]), `${k}: ${q[k]}`);
  const text = reportText(r.log.sessions, { build: 'b', now: 0, key: 'k-secret' }); assert.match(text, /question \{"n":\d+,"id":"left","part":"work"/);
});

test('questions and rests outlast a class that fills the report', () => {
  const log = new TalkLog({ storage: store(), now: () => 0 }); log.begin('ride', { build: 'b', openMic: true });
  log.add('question', { n: 1 }); log.add('rest', { n: 1 });
  for (let i = 0; i < 900; i++) log.add('heard', { text: 'push it' });
  assert.deepEqual(log.sessions[0].lines.slice(0, 2).map(([, t]) => t), ['question', 'rest']);
});

test('in his own words he is let finish, and only then is it written down; nobody answers him, so he can breathe', async () => {
  let once = false;
  const r = ride({ reply: (q) => (q === ASKS.open && !once ? (once = true, { say: ['my legs are burning', 'and I want water'] }) : all(q)) });
  await r.go(22); const q = r.of('question').find((x) => x.id === 'open');
  assert.equal(q.said, 'my legs are burning. and I want water'); assert.equal(r.calls.length, 0);
});

test('a real question, feedback, or feeling unwell comes first, even with a question of ours open', async () => {
  for (const [say, want] of [["how's my power", /watts/], ['my chest hurts', /Stop pedaling/], ['feedback the clock is too small', null]]) {
    const r = await ride({ reply: (q) => (q === PLACE ? 'trainer' : say) }).go(1.7);
    assert.equal(r.of('question').at(-1).result, 'other', say);
    if (want) assert.ok(r.spoken.some((s) => want.test(s.text)), say);
  }
});

test('a ride the page closed on goes on: no second "trainer or road", nothing asked twice', async () => {
  const r = ride({ reply: all }); await r.go(17); const n = r.of('question').length; assert.equal(n, 4);
  const back = ride({ reply: all, storage: r.storage }); back.elapsed = r.elapsed; Object.assign(back.plan, { idx: r.plan.idx, inStep: r.plan.inStep });
  await back.go(35); assert.ok(!back.asked().some((s) => s.text === PLACE));
  assert.deepEqual(back.of('question').map((x) => x.id), ['open', 'effort']);
  assert.match(back.talk.quizSaid()[0], /^You answered 5 of 5 questions\./, 'and the end counts them all');
  assert.doesNotMatch(r.storage.getItem('ride-coach:quiz'), /burning/, 'his own words stay in the report');
});

test('no workout, as in a class: fresh, then hard once it is, then a rest; a few watts either side of a line is not a change', async () => {
  const w = (ms) => (ms < 5 * MIN ? 110 : ms < 12 * MIN ? 215 + (ms % 20000 < 8000 ? -45 : 20) : ms < 16 * MIN ? 90 : ms < 30 * MIN ? 230 : 90);
  const r = await ride({ plan: 'steady', watts: w, reply: onTrainer({ [ASKS.ridden]: 'ten minutes', [ASKS.effort]: '8', [ASKS.open]: 'thirsty' }) }).go(34);
  const q = r.of('question').slice(1).map((x) => [x.id, x.part]);
  assert.deepEqual(q.slice(0, 2), [['ridden', 'fresh'], ['effort', 'fresh']]); assert.deepEqual(q.filter(([, p]) => p === 'work').map(([i]) => i), ['ridden', 'effort']);
  assert.ok(r.of('rest').length <= 2, JSON.stringify(r.of('rest').map((x) => x.secs))); assert.ok(q.length <= 6);
});

test('after the ride, one or two plain lines on the finish screen, and none when nothing was asked', async () => {
  const r = await ride({ plan: 'vo2', reply: all }).go(47); r.talk.stop();
  const lines = r.talk.quizSaid(); assert.ok(lines.length >= 1 && lines.length <= 2);
  assert.match(lines[0], /^You answered 6 of 6 questions\. Your first word took \d\.\d s fresh and \d\.\d s mid-effort\.$/);
  assert.match(lines[1], /^In 45 seconds of rest your heart rate fell \d+ beats after a question, \d+ without one\.$/);
  const html = finishHtml(finishModel({ sum: { moving: '47:00' }, samples: [{ t: 0, watts: 100, hr: 120 }], ftp: 200, maxHr: 190, asked: lines }));
  assert.ok(html.includes(lines[1])); assert.doesNotMatch(finishHtml(finishModel({ sum: { moving: '47:00' }, samples: [], ftp: 200, maxHr: 190 })), /fin-asked/);
  assert.deepEqual(quizLines({ results: [], rests: [] }), []);
  assert.equal(restFall([{ askedAtSec: 90, hr: [[90, 150], [135, 130]] }]), null, 'nothing to compare with');
});

test('a class talking over the question does not cut it in half', async () => {
  const r = ride({ reply: all, cue: (x) => { if (x.talk.quiz.open && x.talk.quiz.open.ended === null) x.talk.words('come on team let us go now'); } });
  await r.go(5); assert.ok(!r.of('question').some((x) => x.result === 'cut')); assert.ok(r.of('question').some((x) => x.early));
});

/* The numbers a real ride is worth it for, by hand: times from the end of the voice, holes in the speech, heart rate in a rest. */
const step = (kind, ms, leftMs, more = {}) => ({ step: { kind, name: kind, rep: 1, reps: 3, ms, ...more }, stepLeftMs: leftMs, elapsedMs: 700000, watts: 210, pct: 105, hr: 171, maxHr: 190, rpm: 88, paused: false, hot: null });
const onIt = (f, now = 1e6) => { const out = []; const q = new Quiz({ trace: (type, d) => out.push([type, d]) }); q.start(now); q.state = 'on'; q.places = 1; q.watch({ ...f, elapsedMs: 0 }, 'hard', now); return { q, out, last: () => out.at(-1)[1] }; };

test('the numbers are what they say: first word, whole answer, longest hole, all from the end of the question', () => {
  const f = step('work', 480000, 170000); const { q, last } = onIt(f); const at = 1e6 + 70000;
  const ask = q.next(f, at); assert.equal(ask.id, 'left'); q.asked(ask, f, at, at + 4000);
  q.voiceEnded(at + 3500); q.voiceEnded(at + 9000);
  q.words(at + 5100); q.words(at + 5600); q.words(at + 8100); q.words(at + 8400);
  assert.equal(q.heard('it is um', { confidence: 0.614, f, now: at + 8500 }), 'heard');
  assert.equal(q.heard('two forty', { confidence: 0.9, f: { ...f, stepLeftMs: 160000 }, now: at + 9000 }), 'taken');
  const d = last();
  assert.deepEqual({ firstSec: d.firstSec, doneSec: d.doneSec, gapSec: d.gapSec, words: d.words, pieces: d.pieces, bits: d.bits, said: d.said, right: d.right, offSec: d.offSec, truthSec: d.truthSec, early: d.early, cue: d.cue, voiceEnd: d.voiceEnd, inStepSec: d.inStepSec, leftSec: d.leftSec, rideSec: d.rideSec, hrPct: d.hrPct },
    { firstSec: 1.6, doneSec: 5.5, gapSec: 2.5, words: 5, pieces: 2, bits: 4, said: 160, right: true, offSec: 0, truthSec: 170, early: undefined, cue: false, voiceEnd: null, inStepSec: 310, leftSec: 170, rideSec: 700, hrPct: 90 });
  assert.deepEqual(d.lines, [['it is um', 0.61], ['two forty', 0.9]]);
});

test('talking keeps the question open, up to a limit; words that were no answer are "unclear", none at all "missed"', () => {
  const f = step('work', 480000, 170000);
  const go = (words) => { const x = onIt(f); const at = 1e6 + 70000; x.q.asked(x.q.next(f, at), f, at, at + 3000); x.q.voiceEnded(at + 3000); for (const w of words) x.q.words(at + 3000 + w); return { ...x, over: (ms, g = f) => x.q.tick(at + 3000 + ms, g) }; };
  const none = go([]); assert.equal(none.over(13900), null); assert.equal(none.over(14000), 'gave-up'); assert.equal(none.last().result, 'missed'); assert.equal(none.last().firstSec, null); assert.ok(none.q.stretch.closed);
  const some = go([2000, 13000]); assert.equal(some.over(14000), null); assert.equal(some.over(15400), null); assert.equal(some.over(15500), 'gave-up'); assert.equal(some.last().result, 'unclear'); assert.equal(some.last().gapSec, 11); assert.equal(some.q.stretch.closed, false);
  const long = go([29000]); assert.equal(long.over(29900), null); assert.equal(long.over(30000), 'gave-up');
  const end = go([]); assert.equal(end.over(5000, { ...f, stepLeftMs: 10900 }), 'gave-up', 'the next step is about to be called');
});

test('a rest: heart rate every 5 s, asked only once it is down, the moment kept, a short one not compared', () => {
  const work = step('work', 480000, 1000); const { q, out } = onIt(work); let now = 1e6 + 480000;
  const rest = (ms, hr, sec) => ({ ...step('rest', ms, ms - sec * 1000), hr });
  for (let s = 0; s < 240; s++) { q.watch(rest(240000, 171 - Math.min(s, 40), s), 'easy', now + s * 1000, s > 200 && s <= 206); if (s === 20) assert.equal(q.next(rest(240000, 151, 97), now + 97000)?.id, 'open'); if (s === 5) assert.equal(q.next(rest(240000, 166, 97), now + 97000), null, 'down only 5 beats'); }
  assert.equal(q.next(rest(240000, 131, 95), now + 95000), null, 'not yet 40% in'); const f = rest(240000, 131, 100);
  q.asked(q.next(f, now + 100000), f, now + 100000, now + 103000); assert.equal(q.heard('legs', { f, now: now + 105000 }), 'heard'); q.words(now + 105000); assert.equal(q.tick(now + 107000, f), null); assert.equal(q.tick(now + 107500, f), 'answered');
  now += 240000; q.watch(step('work', 480000, 479000, { rep: 2 }), 'hard', now);
  const r = out.find(([t]) => t === 'rest')[1];
  assert.deepEqual([r.n, r.after, r.secs, r.askedAtSec, r.quiet, r.talkedSec, r.hr.length], [1, 1, 240, 100, false, 6, 48]); assert.deepEqual(r.hr.slice(0, 3), [[0, 171], [5, 166], [10, 161]]);
  q.watch(rest(60000, 150, 0), 'easy', now + 480000); assert.equal(q.rest, null, 'a one-minute rest is no comparison');
  assert.deepEqual(restFall([{ askedAtSec: 60, hr: [[60, 150], [105, 130]] }, { quiet: true, askedAtSec: null, hr: [[60, 150], [105, 125]] }]), { asked: 20, quiet: 25 });
});

test('with no workout: hard only after a minute of it, a surge is not a rest after it, and a steady hour is asked too', () => {
  const free = (min, hr = 120) => ({ step: null, stepLeftMs: null, elapsedMs: min * MIN, watts: 150, pct: 75, hr, maxHr: 190, rpm: 88, paused: false, hot: null });
  const q = new Quiz(); q.start(0); q.state = 'on'; q.places = 1; q.first = false;
  const run = (from, to, effort) => { for (let s = from; s <= to; s++) q.watch(free(s / 60), effort, s * 1000); return q.stretch; };
  assert.equal(run(0, 100, 'easy').kind, 'fresh'); assert.equal(run(101, 115, 'hard').kind, 'fresh'); assert.equal(run(116, 140, 'hard').phase, 'work');
  assert.equal(q.next(free(2.4), 141000), null, 'not yet a minute'); assert.equal(run(141, 170, 'easy').kind, 'fresh', 'a surge'); assert.equal(q.rest, null);
  run(171, 300, 'hard'); assert.equal(q.next(free(5), 300000).id, 'ridden'); assert.equal(run(301, 330, 'unknown').kind, 'hard', 'a lost sensor is no rest');
  assert.equal(run(331, 360, 'easy').phase, 'rest'); assert.equal(q.next(free(7, 90), 400000), null, 'easy for less than 75 s'); assert.equal(q.next(free(7, 90), 425000).id, 'open');
  const s = new Quiz(); s.start(0); s.state = 'on'; s.places = 1; s.first = false;
  s.watch(free(11), 'easy', 11 * MIN); assert.equal(s.stretch.phase, null); s.watch(free(21), 'easy', 21 * MIN); s.watch(free(21.5), 'easy', 21.5 * MIN); assert.equal(s.stretch.kind, 'steady'); assert.equal(s.next(free(23), 23 * MIN).id, 'ridden');
});

test('one long block: early and late in it, eight minutes apart', async () => {
  const r = await ride({ plan: 'tempo', reply: all }).go(33);
  const at = r.of('question').filter((x) => x.part === 'work').map((x) => [x.id, Math.round(x.inStepSec / 60)]);
  assert.deepEqual(at.map(([i]) => i), ['left', 'effort']); assert.ok(at[0][1] >= 6 && at[1][1] - at[0][1] >= 8, JSON.stringify(at));
});

/* Found by a second reader before the first real ride. */
test('something for the coach, said while a question waits, still gets there; a symptom gets help at once', async () => {
  const at = async (say, q = ASKS.left, by) => { let once = false; const r = ride({ reply: (t) => (t === PLACE ? 'trainer' : t === q && !once ? (once = true, null) : null) }); await r.go(q === ASKS.open ? 19.7 : 1.4); assert.equal(r.talk.quiz.open?.text, q, 'the question is up'); if (by) await r.talk.said(say, by); else { r.talk.words(say); await r.talk.heard(say, 0.9); } await r.go(0.2); return r; };
  for (const say of ['coach should I eat something now', 'I need a break can you make this easier', 'coach should I drop it to five']) { const r = await at(say); assert.equal(r.of('question').at(-1).result, 'other', say); assert.equal(r.calls.length, 1, say); }
  assert.equal((await at('should I ease off here', ASKS.left, 'button')).calls.length, 1);
  for (const say of ['I feel really dizzy', 'my chest hurts']) { const r = await at(say, ASKS.open); assert.ok(r.spoken.some((s) => /Stop pedaling/.test(s.text)), say); }
  const sick = await at('I think I might throw up', ASKS.open); assert.equal(sick.calls.length, 1); assert.equal(sick.of('question').at(-1).result, 'other');
  assert.equal((await at('is it eight minutes')).of('question').at(-1).result, 'answered');
});

test('Stop, then Resume: the road stays quiet, and so does "no more questions"', async () => {
  for (const say of ['out on the road', 'no more questions']) {
    const r = ride({ reply: (q) => (q === PLACE ? say : null) }); await r.go(8); const n = r.spoken.length; r.talk.stop(); r.talk.start({ quiz: true }); await r.go(40);
    assert.deepEqual(r.spoken.slice(n).filter((s) => s.text.endsWith('?')), [], say);
  }
});

test('"no trainer today" is never the trainer', () => {
  for (const t of ["no trainer today I'm on the road", 'off the trainer out on the road', "it isn't the trainer", 'I left the trainer at home', 'trainer no the road']) assert.notEqual(placeSaid(t), 'trainer', t);
});

test('once the questions are done, the coach talks as it always did, on a ride with no workout too', async () => {
  const r = await ride({ plan: 'steady', watts: () => 140, reply: onTrainer({ [ASKS.ridden]: 'ten minutes', [ASKS.effort]: '5' }) }).go(90);
  assert.ok(r.spoken.filter((s) => s.text.endsWith('?')).at(-1).at > 60 * MIN, 'silent from half an hour in');
});

test('every other rest, with no heart rate to go by as well', () => {
  const q = new Quiz(); q.start(0); q.state = 'on'; q.first = false; const quiet = [];
  for (let i = 0; i < 4; i++) { q.watch({ ...step('work', 180000, 1000, { rep: i + 1 }), hr: null }, 'hard', i * 4e5); q.watch({ ...step('rest', 180000, 179000, { rep: i + 1 }), hr: null }, 'easy', i * 4e5 + 2e5); quiet.push(q.rest.quiet); }
  assert.deepEqual(quiet, [false, true, false, true]);
});

test('an answer in the question\'s own words counts and is timed; its tail coming back through the speaker does not', async () => {
  const ten = await ride({ reply: onTrainer({ [ASKS.left]: 'eight minutes', [ASKS.effort]: { say: 'ten', after: 1000 } }) }).go(4);
  const e = ten.of('question').find((x) => x.id === 'effort'); assert.equal(e.said, 10); assert.ok(e.firstSec >= 0 && e.firstSec <= 2, String(e.firstSec));
  const echo = ride({ reply: (q) => (q === PLACE ? { say: 'out on the road', after: 1000 } : null) }); await echo.go(0.6); assert.notEqual(echo.talk.quiz.state, 'off', 'the speaker is not the rider');
});

test('a question cut off takes its answers off the screen; a hushed coach shows it, says nothing, and reads the tap', async () => {
  const c = ride({ reply: onTrainer(), cue: (x) => { if (x.talk.quiz.open?.id === 'left' && !x.did) { x.did = true; x.director.say('Interval 1 in 10 seconds.', 'step'); } } }); await c.go(1.3); await c.go(0.1);
  assert.equal(c.of('question').find((x) => x.id === 'left').result, 'cut'); assert.ok(c.shows.some(([t], i) => t === ASKS.left && c.shows[i + 1]?.[0] === ''));
  const h = ride({ reply: (q) => (q === PLACE ? { tap: 'Trainer' } : null) }); h.director.hushed = true; await h.go(0.6);
  assert.deepEqual(h.asked(), []); assert.ok(h.shows.some(([t, , o]) => t === PLACE && o.opens)); assert.equal(h.of('question')[0].mute, true); assert.equal(h.talk.quiz.state, 'on');
});
