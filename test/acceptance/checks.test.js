/**
 * The ride asks about new features (ADR 0058). Eric, Dec 22: "it's hard for me to remember all the different things to test
 * ... if you can sprinkle in those questions that basically give us feedback that everything is working or identify
 * additional friction points". The rider's questions: "will it remember for me, will it leave the hard parts alone, and does
 * what I say reach whoever fixes it?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Checks, WHY, askOf, GAP_MS, EVERY_MS } from '../../src/checks.js';
import { CHECKS, WENT } from '../../src/ride-checks.js';
import { ASKS, PLACE } from '../../src/quiz.js';
import { verdictSaid } from '../../src/quiz-words.js';
import { reportText } from '../../src/talk-log.js';
import { speechMs } from '../../src/director.js';
import { desk } from '../fixtures/desk.mjs';
import { ride, store, all as effort, MIN } from '../fixtures/quiz-ride.mjs';

const of = (id) => CHECKS.find((e) => e.id === id);
const ASK = Object.fromEntries(CHECKS.map((e) => [askOf(e), e.id]));
const EFFORT = new Set([PLACE, ...Object.values(ASKS)]);
/** Rides 90 minutes with no workout: steady, with four hard efforts of five minutes. */
const LONG = { plan: 'steady', watts: (ms) => ([30, 45, 60, 75].some((m) => ms >= m * MIN && ms < (m + 5) * MIN) ? 205 : 130) };
const all = (q) => (q === ASKS.ridden ? 'about two minutes' : effort(q));
const feature = (text) => ASK[text] ?? CHECKS.find((e) => e.try?.say === text)?.id;
const report = (r) => reportText(r.log.sessions, { build: 'b', now: 0, tail: r.checks.report(r.log.sessions) });

test('a feature is one entry: a question that leads nowhere, answers with both outcomes, and an offer short enough to hear', () => {
  assert.equal(new Set(CHECKS.map((e) => e.id)).size, CHECKS.length);
  for (const e of CHECKS) {
    assert.ok(e.v >= 1 && e.name && typeof e.used === 'function' && (e.it || (e.ask && e.answers)), e.id);
    assert.ok(speechMs(askOf(e)) < 5000, askOf(e)); assert.match(askOf(e), /\?$/);
    assert.doesNotMatch(askOf(e), /better|new|improv|easier|like it|right\?|work(s|ed|ing)?\b/i, `${e.id} leads the witness`);
    const kinds = new Set((e.answers ?? WENT).map(([, v]) => v)); assert.deepEqual([...kinds].sort(), ['friction', 'worked'], e.id);
    for (const [text] of e.answers ?? WENT) assert.ok(text.length <= 12, text);
    if (e.try) assert.ok(speechMs(e.try.say) < 9000 && e.try.show.length <= 45, e.id);
  }
});

test('just used, just asked: on the next easy stretch, and never twice', async () => {
  let at = null; let asked = 0;
  const r = await ride({ ...LONG, features: [of('hush')], reply: (q, x) => (ASK[q] ? (asked = x.now(), { tap: 'Worked' }) : all(q)), cue: (x) => { if (!at && x.elapsed === 35 * MIN) { at = x.now(); x.event('hush', { act: 'hushed', by: 'tap' }); } } }).go(90);
  const c = r.of('check').filter((x) => x.kind === 'ask');
  assert.deepEqual(c.map((x) => [x.feature, x.result, x.by, x.verdict, x.byTap]), [['hush', 'answered', 'tap', 'worked', 1]]);
  assert.ok(asked - at < 7 * MIN, // used as an effort ended, so its five minutes of compared rest come first
     `asked ${(asked - at) / 1000} s after`);
  const next = await ride({ ...LONG, features: [of('hush')], reply: all, storage: r.storage, cue: (x) => { if (x.elapsed === 30 * MIN) x.event('hush', { act: 'hushed', by: 'tap' }); } }).go(60);
  assert.equal(next.of('check').length, 0, 'answered last ride, so not asked again');
  const changed = await ride({ ...LONG, features: [{ ...of('hush'), v: 2 }], reply: all, storage: r.storage }).go(60);
  assert.ok(changed.of('check').length > 0, 'a changed feature is asked about again');
});

test('ninety minutes: a handful of features, the effort questions exactly as they were, and nothing in a hard part or a compared rest', async () => {
  const plain = await ride({ ...LONG, reply: all }).go(90);
  // a rider who tries what is offered, and pauses once
  const uses = { lab: ['lab', { id: 'pivots', picked: true }], over: ['talk:heard', { act: 'answer', cutIn: true }], hush: ['hush', { act: 'hushed', by: 'voice' }], views: ['view', {}], laps: ['talk:heard', { act: 'setting', why: 'marked a lap' }], note: ['talk:feedback', {}], ask: ['talk-asked', { intent: 'power' }] };
  let todo = []; let read = 0;
  const cue = (x) => {
    for (; read < x.spoken.length; read++) { const e = CHECKS.find((k) => k.try?.say === x.spoken[read].text); if (e) todo.push([x.now() + 20000, uses[e.id]]); }
    for (const [, u] of todo.filter(([at]) => at <= x.now())) x.event(...u);
    todo = todo.filter(([at]) => at > x.now());
    if (x.elapsed === 52 * MIN) x.event('resume');
  };
  const r = await ride({ ...LONG, features: CHECKS, reply: (q) => (ASK[q] ? 'that worked fine' : all(q)), cue }).go(90);
  const mine = r.spoken.filter((s) => feature(s.text)); const asks = r.of('check').filter((x) => x.kind === 'ask');
  assert.ok(asks.length >= 4 && asks.length <= 7, `${asks.length} features asked about`);
  assert.deepEqual(r.spoken.filter((s) => EFFORT.has(s.text)).map((s) => s.text), plain.spoken.filter((s) => EFFORT.has(s.text)).map((s) => s.text), 'the measurement keeps its questions');
  const hard = (at) => [30, 45, 60, 75].some((m) => at > m * MIN + 30000 && at < (m + 5) * MIN);
  for (const s of mine) assert.ok(!hard(s.at), `${s.text} in a hard part, ${(s.at / MIN).toFixed(1)} min`);
  // a rest being compared: from the end of an effort until its heart rate is no longer written down (5 min)
  for (const s of mine) assert.ok(![35, 50, 65, 80].some((m) => s.at >= m * MIN && s.at < (m + 5) * MIN), `${s.text} in a compared rest, ${(s.at / MIN).toFixed(1)} min`);
  const effortAt = r.spoken.filter((s) => EFFORT.has(s.text)).map((s) => s.at);
  for (const s of mine) for (const e of effortAt) assert.ok(Math.abs(s.at - e) >= 60000, `${s.text} sits ${Math.abs(s.at - e) / 1000} s from an effort question`);
  const gaps = asks.map((x) => x.rideSec).slice(1).map((s, i) => s - asks[i].rideSec); assert.ok(gaps.every((g) => g * 1000 >= GAP_MS - 1000), String(gaps));
  assert.ok(r.of('check').every((x) => x.verdict !== 'friction') && r.calls.every((c) => !JSON.stringify(c).includes('that worked fine')), 'his answers stay on the phone');
});

test('a planned workout keeps its warm-up questions first, and features wait for the cool-down', async () => {
  const r = await ride({ features: CHECKS, reply: (q) => (ASK[q] ? 'fine' : all(q)), cue: (x) => { if (x.elapsed === 20 * MIN) x.event('view', {}); } }).go(56);
  const at = r.spoken.filter((s) => feature(s.text)).map((s) => s.part);
  assert.ok(at.length >= 2 && at.every((p) => p === 'warmup' || p === 'cooldown'), String(at));
  assert.deepEqual(r.of('question').map((x) => x.result), Array(6).fill('answered'));
});

test('an offer comes once, on an untried feature, and doing it brings the question; hushed, nothing is offered', async () => {
  const offers = async (hushed) => {
    const r = ride({ ...LONG, features: [of('views')], reply: all }); r.director.hushed = hushed; await r.go(1);
    r.director.hushed = hushed; if (hushed) await r.talk.tapped('Trainer'); return r.go(45);
  };
  const r = await offers(false); assert.deepEqual(r.of('check').map((x) => x.kind), ['try'], 'once a ride, tried or not');
  assert.equal((await offers(true)).of('check').length, 0);
  let on = false;
  const did = await ride({ ...LONG, features: [of('views')], reply: (q) => (ASK[q] ? 'pretty smooth' : all(q)), cue: (x) => { if (!on && x.spoken.at(-1)?.text === of('views').try.say) { on = true; x.event('view', {}); } } }).go(30);
  assert.deepEqual(did.of('check').map((x) => [x.kind, x.verdict]), [['try', undefined], ['ask', 'worked']]);
  assert.ok(did.of('check')[1].rideSec - did.of('check')[0].rideSec < 60, 'and soon, while he remembers');
  assert.ok(did.shows.some(([t]) => t === of('views').try.show) && !did.shows.some(([t]) => t === of('views').try.say), 'the screen gets a few words, not the speech');
});

test('trouble said with one tap gets one more question, in his words, and both reach the report', async () => {
  const r = await ride({ ...LONG, features: [of('start'), of('views')], reply: (q) => (q === askOf(of('start')) ? { tap: "Didn't work" } : q === WHY ? 'the start button was hard to find' : all(q)) }).go(12);
  assert.deepEqual(r.of('check').filter((x) => x.kind !== 'try').map((x) => [x.kind, x.verdict ?? x.said]), [['ask', 'friction'], ['why', 'the start button was hard to find']]);
  const text = report(r); const end = text.slice(text.indexOf('## New features'));
  assert.match(end, /Caused friction:\n- The new start screen: "the start button was hard to find" \(used 1 time\)/);
  assert.match(end, /Still untried:\n- Changing screens/); assert.ok(text.trimEnd().endsWith(end.trimEnd()), 'last in the report, where it is found');
  assert.match(r.checks.said()[0], /^New features: 1 to fix, 1 still to try\.$/);
  assert.doesNotMatch(r.storage.getItem('ride-coach:checks'), /button/, 'his words are kept in the report alone');
});

test('"not now" to the follow-up is only about that; "skip" and silence leave him alone for a while, not the effort questions', async () => {
  const twice = [of('start'), of('views')];
  const use = (x) => { if (x.elapsed === 6 * MIN) x.event('view', {}); };
  const later = await ride({ ...LONG, features: twice, cue: use, reply: (q) => (q === askOf(of('start')) ? { tap: 'So-so' } : q === WHY ? { tap: 'Not now' } : ASK[q] ? 'good' : all(q)) }).go(19);
  assert.deepEqual(later.of('check').map((x) => [x.kind, x.result]), [['ask', 'answered'], ['why', 'skipped'], ['ask', 'answered']]);
  for (const reply of ['skip', null]) {
    const r = await ride({ ...LONG, features: twice, cue: use, reply: (q) => (ASK[q] ? reply : all(q)) }).go(27);
    const c = r.of('check'); assert.equal(c[0].result, reply ? 'skipped' : 'missed');
    assert.ok(!c[1] || c[1].rideSec - c[0].rideSec >= 15 * 60, `${reply}: next after ${c[1]?.rideSec - c[0].rideSec} s`);
    assert.equal(r.of('question').filter((x) => x.part === 'steady').length, 1, 'the effort questions still come');
  }
});

test('nothing on the road, after "no more questions", or in a practice ride, and practice proves nothing', async () => {
  const road = await ride({ ...LONG, features: CHECKS, reply: (q) => (q === PLACE ? 'out on the road' : 'fine'), cue: (x) => { if (x.elapsed === MIN) x.event('view', {}); } }).go(60);
  assert.equal(road.of('check').length, 0); assert.equal(road.checks.sorted().used.some((e) => e.id === 'views'), true, 'but what he used is known');
  const off = ride({ ...LONG, features: CHECKS, reply: all }); await off.go(2); await off.talk.heard('no more questions', 0.9); await off.go(50); assert.equal(off.of('check').length, 0);
  const demo = ride({ ...LONG, features: CHECKS, quiz: false, reply: all }); demo.event('view', {}); await demo.go(30);
  assert.equal(demo.of('check').length, 0); assert.equal(demo.checks.sorted().untried.length, CHECKS.length); assert.deepEqual(demo.checks.report([]), []);
});

test('hushed, he is left alone, and the question about it comes once the voice is back', async () => {
  const r = ride({ ...LONG, features: [of('hush')], reply: (q) => (ASK[q] ? { tap: 'Worked' } : all(q)) }); await r.go(4);
  r.event('hush', { act: 'hushed', by: 'voice' }); r.director.hushed = true; r.director.muted = () => true; const n = r.spoken.length;
  await r.go(8); assert.equal(r.spoken.length, n); assert.equal(r.of('check').filter((x) => x.kind === 'ask').length, 0);
  r.event('hush', { act: 'back', by: 'tap' }); r.director.hushed = false; await r.go(1);
  assert.deepEqual(r.of('check').filter((x) => x.kind === 'ask').map((x) => [x.feature, x.verdict, x.byVoice, x.slips]), [['hush', 'worked', 1, undefined]]);
});

test('a ride the page closed on goes on: what was asked stays asked, and nothing is counted twice', async () => {
  const f = [of('start'), of('views')]; const reply = (q) => (ASK[q] ? 'good' : all(q));
  const r = ride({ ...LONG, features: f, reply }); await r.go(8); assert.equal(r.of('check').filter((x) => x.feature === 'start').length, 1);
  const back = ride({ ...LONG, features: f, reply, storage: r.storage }); back.elapsed = 8 * MIN; await back.go(10);
  assert.equal(back.of('check').filter((x) => x.feature === 'start').length, 0);
  assert.match(back.checks.report([]).join('\n'), /The new start screen \(used 1 time\)/);
});

test('what the app sees by itself: how it was done, taken back at once, and time on each screen', () => {
  const lines = []; const c = new Checks({ storage: store(), trace: (type, d) => lines.push([type, d]) }); c.start(0);
  c.seen('hush', { act: 'hushed', by: 'voice' }, 1000); c.seen('hush', { act: 'back', by: 'tap' }, 5000); c.seen('hush', { act: 'hushed', by: 'tap' }, 60000); c.seen('hush', { act: 'back', by: 'tap' }, 90000);
  assert.match(c.report([]).join('\n'), /Hushing the coach \(used 2 times, 1 by tap, 1 by voice, 1 taken back at once\)/);
  c.on('dial'); c.on('dial'); c.on('overview'); c.stop(); assert.deepEqual(lines.at(-1), ['screens', { dial: 2, overview: 1 }]);
  for (const [type, d, id] of [['talk:heard', { act: 'setting', why: 'marked a lap' }, 'laps'], ['talk-asked', { intent: 'hr' }, 'ask'], ['talk:feedback', {}, 'note'], ['resume', {}, 'pause'], ['coach-cue', {}, 'cues'], ['talk:question', { by: 'tap' }, 'taps'], ['view', {}, 'views'], ['ride-on', {}, 'start']]) assert.ok(of(id).used(type, d), id);
  for (const [type, d, id] of [['talk:heard', { act: 'setting', why: 'undone' }, 'laps'], ['talk-asked', { intent: 'setting' }, 'ask'], ['pause', {}, 'pause'], ['talk:question', { by: 'voice' }, 'taps']]) assert.ok(!of(id).used(type, d), `${id} ${type}`);
});

test('every event an entry listens for is one the page really sends', () => {
  const src = ['app.js', 'talk-ui.js', 'talk-session.js', 'laps-ui.js', 'checks.js', 'quiz.js'].map((f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8')).join('\n');
  for (const type of ['hush', 'lap-undone', 'talk-asked', 'coach-cue', 'resume', 'ride-on', 'view', 'heard', 'feedback', 'question']) assert.ok(src.includes(`'${type}'`), type);
});

test('"how did it go" is read as it is said; trouble wins over a polite start, and unclear words are kept to be read', () => {
  for (const t of ['good', 'worked great', 'yeah it was fine', 'not bad', 'no problems at all', 'pretty easy', 'not a problem', 'no it was fine', "can't complain"]) assert.equal(verdictSaid(t), 'worked', t);
  for (const t of ["it didn't work", 'it worked but I had to tap it twice', 'so-so', 'kind of slow', "couldn't find it", 'not great', 'yeah it crashed', 'yeah it ignored me', 'it felt like it lagged', "I'd like it bigger"]) assert.equal(verdictSaid(t), 'friction', t);
  for (const t of ['I was looking at the road strip', '', 'hmm', 'yeah']) assert.equal(verdictSaid(t), null, t);
});

test('one feature a quarter of an hour, saved up but never two in a row; what he did himself comes before an offer, and an offer before what happens anyway', () => {
  const list = ['steps', 'hush', 'start', 'views', 'laps', 'pause', 'cues'].map(of); // the rule, whatever is newest today
  const c = new Checks({ storage: store(), list }); c.start(0); c.seen('view', {}, 0);
  assert.equal(c.next(10000, { quietMs: 0 }), null, 'not before it has had time to work'); assert.equal(c.next(20000).check, 'views');
  assert.equal(c.next(5000, { quietMs: 44000 }), null); assert.equal(c.next(5000, { quietMs: 45000 }).kind, 'try');
  c.offered('hush', 0); assert.equal(c.next(GAP_MS), null, 'past the gap, but its turn is not up');
  const d = new Checks({ storage: store(), list }); d.start(0); d.offered('hush', 0);
  assert.equal(d.next(GAP_MS - 1, { elapsedMs: EVERY_MS }), null); assert.equal(d.next(GAP_MS, { elapsedMs: 1 }).check, 'views', 'the first turn is there from the start');
  d.offered('views', GAP_MS); assert.equal(d.next(3 * GAP_MS, { elapsedMs: EVERY_MS }), null); assert.equal(d.next(3 * GAP_MS, { elapsedMs: EVERY_MS + 1 }).check, 'laps');
  for (let i = 0; i < 3; i++) d.seen('coach-cue', {}, 0);
  assert.equal(d.next(3 * GAP_MS, { elapsedMs: EVERY_MS * 9 }).kind, 'try'); d.seen('resume', {}, 0); assert.equal(d.next(3 * GAP_MS, { elapsedMs: EVERY_MS * 9 }).check, 'pause');
});

test('no question in an interval, even when no sensor says it is hard yet (lagging heart rate, or none)', async () => {
  for (const plan of ['vo2', 'threshold', 'sweetspot', 'tempo']) {
    const r = ride({ plan, features: CHECKS, reply: (q) => (ASK[q] ? 'fine' : all(q)), cue: (x) => { x.talk.quiz.queue.work = []; if (x.elapsed % (4 * MIN) === 0) x.event('view', {}); } });
    r.talk.starter.effortOf = () => 'easy'; await r.go(56);
    assert.ok(r.of('check').length > 0); assert.deepEqual(r.spoken.filter((s) => feature(s.text) && s.part === 'work').map((s) => s.text), [], plan);
  }
  const easy = await ride({ plan: 'endurance', features: CHECKS, reply: all }).go(50); assert.ok(easy.spoken.some((s) => feature(s.text) && s.part === 'work'), 'an endurance block is easy enough');
});

test('doing what the offer says counts at once, and is not taken for the coach\'s own voice', async () => {
  let at = 0;
  const r = await ride({ ...LONG, features: [of('ask')], reply: (q) => (ASK[q] ? 'good' : all(q)), cue: (x) => { if (!at && x.spoken.at(-1)?.text === of('ask').try.say && x.now() > x.director.until + 2000) { at = x.now(); x.talk.heard("how's my power", 0.9); } } }).go(20);
  assert.ok(at && r.spoken.some((s) => / watts\. /.test(s.text)), 'answered');
});

test('an answer that has the word feedback in it is an answer; a new note is still a note', async () => {
  const say = async (text) => { const r = await ride({ ...LONG, features: [of('note')], reply: (q) => (ASK[q] ? text : all(q)), cue: (x) => { if (x.elapsed === 4 * MIN) x.event('talk:feedback'); } }).go(9); return [r.of('check').find((x) => x.kind === 'ask')?.result, r.of('feedback').length]; };
  assert.deepEqual(await say('the feedback was fine'), ['answered', 0]); assert.deepEqual(await say('feedback worked fine'), ['answered', 0]);
  assert.deepEqual(await say('feedback the clock should be bigger on the overview'), ['other', 1]);
});

test('what got in the way stays on the phone, whatever words are in it, but a real symptom gets help', async () => {
  const say = (text) => ride({ ...LONG, features: [of('start')], reply: (q) => (ASK[q] ? { tap: 'So-so' } : q === WHY ? text : all(q)) }).go(7);
  const strap = await say('the chest strap kept dropping'); assert.equal(strap.of('check').at(-1).said, 'the chest strap kept dropping'); assert.equal(strap.calls.length, 0);
  assert.ok((await say('my chest hurts')).spoken.some((s) => /Stop pedaling/.test(s.text)));
});

test('whatever another version left on the phone, the ride goes on and the report opens', () => {
  for (const junk of ['{', '"x"', '{"mem":"x"}', '{"mem":{"hush":{"v":1,"uses":2,"state":"brilliant"},"views":null},"ride":{"seen":null}}', '{"mem":{"gone":{"v":1,"uses":3,"state":"worked"}},"ride":{}}']) {
    const s = store(); s.setItem('ride-coach:checks', junk); const c = new Checks({ storage: s });
    c.start(0); c.seen('view', {}, 0); c.resume(); c.next(30000); assert.ok(Array.isArray(c.said()) && Array.isArray(c.report([])), junk);
  }
});

test('"skip" holds through Stop and Resume, an answer that never comes is let go after two rides, and a cut question may come again', async () => {
  const r = ride({ ...LONG, features: [of('start'), of('views')], reply: (q) => (ASK[q] ? 'skip' : all(q)) }); await r.go(5); assert.equal(r.of('check').at(-1).result, 'skipped');
  const back = ride({ ...LONG, features: [of('start'), of('views')], reply: all, storage: r.storage }); back.elapsed = 5 * MIN; await back.go(10); assert.equal(back.of('check').length, 0);
  const s = store(); const q = { check: 'pause', kind: 'ask' };
  for (const [n, left] of [[1, 'pause'], [2, undefined]]) { const c = new Checks({ storage: s, list: [of('pause')] }); c.start(0); c.seen('resume', {}, 0); c.closed(q, 'missed', {}, 30000, {}); const d = new Checks({ storage: s, list: [of('pause')] }); d.start(0); d.seen('resume', {}, 0); assert.equal(d.next(30000)?.check, left, `after ${n}`); }
  const c = new Checks({ storage: store(), list: [of('pause')] }); c.start(0); c.seen('resume', {}, 0);
  for (const still of ['pause', 'pause', undefined]) { c.closed(q, 'cut', {}, 30000, {}); assert.equal(c.next(31000)?.check, still); }
});

test('talking over the coach counts when it stopped for a line meant for it, not for a line said after it, and not for a class', async () => {
  const COACH = 'That is a lovely start, so ease into the warm-up and let your heart rate come to you slowly over the next few minutes.';
  const uses = (r) => r.lines('heard').filter((d) => of('over').used('talk:heard', d)).length;
  const say = async (text, at, o) => { const r = desk({ reply: () => 'SKIP', ...o }); await r.wait(20000); r.director.answer(COACH); await r.wait(at); await r.talks(text); await r.wait(9000); return r; };
  for (const hears of ['near', 'even', 'headset']) {
    assert.equal(uses(await say('feedback the numbers on this screen are too small to read', 1500, { hears })), 1, hears);
    assert.equal(uses(await say('how is my power', 9000, { hears })), 0, `${hears}: the coach had finished`);
    assert.equal(uses(await say('come on team we are almost at the top of this climb now', 1500, { hears })), 0, `${hears}: a class`);
    const r = desk({ hears }); await r.wait(20000); r.director.answer(of('over').try.say); await r.wait(2500); await r.talks("how's my power"); await r.wait(9000);
    assert.equal(uses(r), 1, `${hears}: tried at once, over the offer itself`);
  }
  const alone = desk(); await alone.wait(20000); alone.director.answer(of('over').try.say); await alone.wait(9000); assert.equal(uses(alone), 0, 'its own offer');
});
