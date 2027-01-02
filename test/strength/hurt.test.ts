/** "Anything hurting, not just tired?": what each answer does to the day, by tap and by voice in the same words. Made-up lifter. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HurtAsk } from '../../src/strength/hurt-ask.ts';
import { areaIn, dayWith } from '../../src/strength/hurt.ts';
import { readBody, saveHurt } from '../../src/strength/body-log.ts';
import { resolveDay } from '../../src/strength/program.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { nextForWorkout, liftUpdates } from '../../src/strength/progression.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const HOUR = 3600000;
const T = new Date(2030, 0, 10, 7).getTime();
const day = (id) => resolveDay(id, { kit });
const ask = (o = {}) => new HurtAsk({ storage: memoryStorage(), workout: day('u4a'), kit, now: T, ...o });
const names = (w) => w.items.map((it) => it.ex);
const lb = (w, ex) => w.items.find((it) => it.ex === ex)?.weight;

test('No is one tap: the day is as planned, and the no is kept so it breaks a run', () => {
  const storage = memoryStorage();
  let over = null;
  const h = ask({ storage, onClose: (o) => { over = o; } });
  assert.deepEqual(h.view().options.map((o) => o[1]), ['No', 'Back', 'Shoulders', 'Chest', 'Arms', 'Core', 'Legs'], 'no, and every part: both are on the screen');
  assert.equal(h.line(), 'Anything hurting, not just tired? Say “no” or “my shoulder”.', 'out loud, the words the screen shows');
  assert.equal(h.tap('no'), '');
  assert.deepEqual([h.open, over.off, names(h.workout)], [false, false, names(day('u4a'))]);
  assert.deepEqual(readBody(storage).hurt, [{ at: T, where: {} }]);
});

test('it hurts to move: the lifts that use it go, the ones it helps get lighter, none goes up, and the words say which', () => {
  let got = null;
  const h = ask({ onDay: (w) => { got = w; } });
  h.tap('yes');
  assert.equal(h.view().title, 'Where does it hurt?');
  h.tap('arms');
  assert.equal(h.view().title, 'When do your arms hurt?');
  const line = h.tap('yes');
  assert.match(line, /^Close-grip press and hammer curl: out today\. Lighter: .*bench press.*\. Anywhere else\?$/);
  assert.deepEqual(names(got), ['db-bench', 'row', 'lateral-raise']);
  assert.deepEqual([lb(got, 'db-bench'), lb(got, 'row'), lb(got, 'lateral-raise')], [17.5, 17.5, 5]);
  assert.ok(got.items[0].asIs && !got.items[2].asIs);
  const { title, options, news } = h.view();
  assert.deepEqual([title, options.map((o) => o[1])], ['Anywhere else?', ['No', 'Back', 'Shoulders', 'Chest', 'Arms', 'Core', 'Legs']], 'the question that was asked');
  assert.equal(news.title, 'Easier on your arms today');
  assert.deepEqual(news.lifts.filter((l) => l.out).map((l) => l.name), ['Close-grip press', 'Hammer curl']);
});

test('only with weight: the same lifts, a step lighter', () => {
  const h = ask();
  h.tap('yes'); h.tap('arms'); h.tap('no');
  assert.deepEqual(names(h.workout), names(day('u4a')));
  assert.deepEqual(['close-press', 'hammer-curl', 'row'].map((ex) => lb(h.workout, ex)), [10, 10, 20], 'a lift it only helps keeps its weight and stays there');
  assert.ok(h.workout.items.filter((it) => it.asIs).length === 4);
});

test('what an answer did, lift by lift: from one weight to another, and which ones stay because it only helps with them', () => {
  const told = { ...day('u4a'), items: day('u4a').items.map((it) => ({ ...it, guess: it.ex === 'hammer-curl' })) };
  const h = ask({ workout: told });
  h.tap('arms');
  assert.equal(h.tap('no'), 'Lighter for your arms: close-grip press and hammer curl. Anywhere else?');
  assert.equal(h.view().news.title, 'Only the close-grip press and hammer curl get lighter', 'the presses and rows stay as they were');
  const [press, curl] = h.view().news.lifts;
  assert.deepEqual([press, curl], [{ name: 'Bench press', same: true }, { name: 'One-arm row', same: true }]);
  const lighter = h.view().news.lifts.filter((l) => l.to);
  assert.deepEqual(lighter, [{ name: 'Close-grip press', from: '12.5', to: '10 lb each' }, { name: 'Hammer curl', from: '12.5', to: '10 lb each' }], 'a guess too: it is what they will pick up');
});

test('a part named on the first screen skips a step, and one that was misheard can be taken back', () => {
  const h = ask();
  h.tap('legs');
  assert.deepEqual([h.step, h.view().back], ['move', ['where', 'Not my legs']]);
  assert.equal(h.tap('where'), 'Where does it hurt?');
  h.tap('arms');
  assert.deepEqual([h.area, h.hurts], ['arms', {}], 'nothing was kept of the wrong one');
});

test('every example the screen gives is one the coach understands', () => {
  const at = { ask: [], where: ['yes'], move: ['my elbow'], more: ['my elbow', 'yes'] };
  for (const [step, lines] of Object.entries(at)) {
    const now = () => { const h = ask(); lines.forEach((l) => h.hear(l)); return h; };
    assert.equal(now().step, step);
    for (const line of now().view().say) { const h = now(); h.hear(line); assert.equal(h.asked, 0, `${step}: "${line}"`); assert.notEqual(h.step, step === 'more' ? 'more' : step, `${step}: "${line}"`); }
  }
});

test('a second place adds to the first', () => {
  const h = ask();
  h.tap('yes'); h.tap('arms'); h.tap('yes'); h.tap('yes'); h.tap('back'); h.tap('yes');
  assert.deepEqual(names(h.workout), ['db-bench', 'lateral-raise']);
  assert.deepEqual(h.sore, ['arms', 'back']);
});

test('a sore shoulder counts for the presses that lean on it, a sore lower back for the hinges', () => {
  assert.deepEqual(names(dayWith(day('u4a'), { shoulders: 'move' }, kit).workout), ['row', 'hammer-curl']);
  const legs = names(dayWith(day('l4a'), { back: 'move' }, kit).workout);
  assert.ok(!legs.includes('rdl') && !legs.includes('split-squat') && legs.includes('leg-extension'), legs.join());
});

test('two workouts running: that part rests without another question, and it says to have it looked at', () => {
  const storage = memoryStorage();
  saveHurt(storage, T - 72 * HOUR, { arms: 'load' });
  const sessions = [{ at: T - 72 * HOUR + 60000 }];
  const h = ask({ storage, sessions });
  assert.match(h.view().sub, /^Monday you said: arms\. Your answers stay on this device\.$/);
  h.tap('yes');
  const line = h.tap('arms');
  assert.match(line, /^Your arms hurt two workouts running, so they rest today\. Get them looked at\./);
  assert.ok(!names(h.workout).includes('hammer-curl'));
  // not a run: a workout with a no in between, another part, a second try on the same day
  const other = memoryStorage();
  saveHurt(other, T - 72 * HOUR, { arms: 'load' });
  saveHurt(other, T - 48 * HOUR, {});
  const between = ask({ storage: other, sessions: [{ at: T - 48 * HOUR + 60000 }, ...sessions] });
  between.tap('yes'); between.tap('arms');
  assert.equal(between.step, 'move');
  assert.equal(ask({ storage, sessions }).again('legs'), false);
  const today = memoryStorage();
  saveHurt(today, T - 3 * HOUR, { arms: 'load' });
  assert.equal(ask({ storage: today }).again('arms'), false);
});

test('all of the day uses it: nothing to start, and one way back', () => {
  let over = null;
  const h = ask({ workout: { ...day('l4a') }, onClose: (o) => { over = o; } });
  h.tap('yes'); h.tap('legs'); 
  assert.match(h.tap('yes'), /^Everything today uses your legs\. Leave it for another day\.$/);
  assert.deepEqual(h.view().options, [['leave', 'Back']]);
  h.tap('leave');
  assert.equal(over.off, true);
});

test('said "sore or hurt" about a missed day this morning: it asks where, not whether', () => {
  const h = ask({ misses: [{ day: '2030-01-09', why: 'sore', at: T - HOUR }] });
  assert.equal(h.view().title, 'You said sore or hurt. Where?');
  assert.deepEqual(h.view().options.at(-1), ['no', 'Just tired']);
  assert.equal(ask({ misses: [{ day: '2030-01-07', why: 'sore', at: T - 50 * HOUR }] }).view().title, 'Anything hurting, not just tired?');
});

test('an answer from a moment ago still holds: the page closed, or a second workout follows', () => {
  const storage = memoryStorage();
  const a = ask({ storage });
  a.tap('yes'); a.tap('arms'); a.tap('yes');
  const b = ask({ storage, now: T + 60000 });
  assert.deepEqual([b.open, names(b.workout)], [false, ['db-bench', 'row', 'lateral-raise']]);
});

test('by voice, in one breath or in three, and "ready" is never kept as a no', () => {
  const say = (...lines) => { const h = ask(); return { h, last: lines.map((l) => h.hear(l)).at(-1) }; };
  assert.equal(say('no').h.open, false);
  assert.equal(say('nope, all good').h.open, false);
  assert.equal(say('just tired').h.open, false);
  assert.equal(say('no just a bit sore').h.open, false);
  assert.equal(say('yes').h.step, 'where');
  assert.equal(say('my left elbow').h.area, 'arms');
  assert.equal(say('yeah my knee a little').h.area, 'legs');
  assert.deepEqual(say('my elbow', 'yes').h.hurts, { arms: 'move' });
  assert.deepEqual(say('my elbow', 'only when I lift').h.hurts, { arms: 'load' });
  const all = say('my elbow', 'no', 'no');
  assert.deepEqual([all.h.open, all.h.hurts], [false, { arms: 'load' }]);
  let go = null;
  const h = ask({ onClose: (o) => { go = o.go; } });
  assert.match(h.hear("I'm ready"), /^One thing first\. Anything hurting\?/);
  assert.deepEqual([h.open, go], [true, null], 'asked once more');
  h.hear('ready');
  assert.deepEqual([h.open, go, h.before().length, readBody(h.storage).hurt.length], [false, true, 0, 0], 'on with it, and nothing written down');
  const part = say('my elbow', 'ready');
  assert.deepEqual([part.h.open, part.h.step, part.h.area], [true, 'move', 'arms'], 'a part they named is not dropped for a ready');
  assert.deepEqual(say('my elbow', 'only when I lift', 'ready').h.hurts, { arms: 'load' });
  assert.match(say('what is my first lift').last, /^Say “no” or “my shoulder”: legs/);
  assert.equal(say('blah', 'blah blah').last, 'Tap it on the screen.');
  for (const [t, a] of [['rotator cuff', 'shoulders'], ['lower back', 'back'], ['wrist', 'arms'], ['hamstring', 'legs'], ['nothing', null]]) assert.equal(areaIn(t), a, t);
});

test('a lighter day leaves the numbers for next time alone, and never sends one up', () => {
  const { workout } = dayWith(day('u4a'), { arms: 'load' }, kit);
  const log = workout.items.flatMap((it) => Array.from({ length: it.sets }, () => ({ kind: 'work', ex: it.ex, reps: it.high, weight: it.weight, rir: 4 })));
  const next = nextForWorkout(madeUp(workout), log, kit);
  assert.deepEqual(next.map((n) => n.action), ['none', 'none', 'none', 'none', 'up']);
  assert.deepEqual(Object.keys(liftUpdates(madeUp(workout), next, {})), ['lateral-raise']);
});

test('deleted where they show: every answer, and nothing else kept beside them', () => {
  const storage = memoryStorage();
  storage.setItem('domestique:strength:body', JSON.stringify({ energy: [{ at: 5, n: 3 }], hurt: [{ at: T - 72 * HOUR, where: { legs: 'load' } }, { at: T - 48 * HOUR, where: {} }] }));
  const h = ask({ storage });
  assert.equal(h.view().wipe, 'Delete all 2 answers');
  h.wipe();
  assert.deepEqual([readBody(storage).hurt, readBody(storage).energy, h.view().wipe, h.view().sub], [[], [{ at: 5, n: 3 }], '', '']);
});

test('nothing here claims to prevent an injury or names a condition', () => {
  const lines = [];
  for (const id of ['u4a', 'l4a', 'u4b', 'l4b']) for (const a of ['arms', 'legs', 'back', 'chest', 'shoulders', 'core']) for (const how of ['yes', 'no']) {
    const h = ask({ workout: day(id) });
    h.tap('yes'); h.tap(a); lines.push(h.tap(how), h.view().title);
  }
  assert.doesNotMatch(lines.join('\n'), /injur|prevent|tend[io]n|strain|sprain|itis|safe\b|undefined|null/i);
});

test('when it hurts, in their own words: "it doesn\'t hurt to move" is no all clear', () => {
  for (const [line, hurts] of [['any time', 'move'], ['any time I move it', 'move'], ['always', 'move'], ['when I lift my arm', undefined], ["even when I don't move it", 'move'], ['only with weight', 'load'], ["it doesn't hurt to move", 'load'], ['not when I move it', 'load'], ['when I lift', 'load'], ['under load', 'load']]) {
    const h = ask();
    h.hear('my elbow'); h.hear(line);
    assert.deepEqual([h.hurts.arms, h.step], [hurts, hurts ? 'more' : 'move'], line);
  }
});

test('in a great mood nothing hurts: a part of the body named with joy is not pain, and "no" is a no', () => {
  const hear = (...lines) => { let go; const h = ask({ onClose: (o) => { go = o.go; } }); lines.forEach((l) => h.hear(l)); return { open: h.open, step: h.step, hurts: h.hurts, go }; };
  for (const [line, go] of [["arms day, let's go", true], ["I'm great, let's go", true], ['ready to rock', true], ['haha no I slept like a rock', false], ['on my side no problems', false], ['my back is great', false], ['nothing hurts', false], ['no pain at all', false], ['not bad', false]] as const) {
    assert.deepEqual(hear(line), { open: false, step: null, hurts: {}, go }, line);
  }
  for (const line of ["I'm back baby", 'big arms today baby', 'chest day', "don't know, my shoulder", 'not ready yet']) assert.deepEqual(hear(line), { open: true, step: 'ask', hurts: {}, go: undefined }, `${line}: asked again, nothing taken from it`);
  for (const line of ["my shoulder isn't great", "elbow doesn't feel right", 'all good but my knee', 'no but my hip hurts', 'my left knee', 'I pulled something in my back']) assert.equal(hear(line).step, 'move', `${line}: that does hurt`);
  for (const no of ["it doesn't hurt", "no they're great"]) assert.deepEqual(hear('my elbow', no), { open: false, step: null, hurts: {}, go: false }, no);
  const h = ask();
  h.tap('yes'); h.tap('arms');
  assert.deepEqual(h.view().options.map((o) => o[1]), ['Any time I move them', 'Only with weight', "They don't hurt"], 'a wrong tap has a way out');
  h.tap('not');
  assert.deepEqual([h.open, h.hurts], [false, {}]);
});
