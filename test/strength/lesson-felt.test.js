/** "Where did you feel it most?" (src/strength/lesson/felt.js): one tap or word, once; a joint goes to the pain question; nothing leaves the phone. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FeltAsk, PAIN_WAIT_MS, WAIT_MS, spotIn } from '../../src/strength/lesson/felt.js';
import { letGoBy, lastFelt, readFelt, saveFelt } from '../../src/strength/lesson/felt-log.js';
import { Lessons } from '../../src/strength/lesson/live.js';
import { ON } from '../../src/strength/lesson/index.js';
import { LESSONS } from '../../src/strength/lesson/lines.js';
import { questionOf } from '../../src/strength/ask-ui.js';
import { clearHurt, readBody, saveHurt } from '../../src/strength/body-log.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { DAYS } from '../../src/strength/program.js';
import { Session } from '../../src/strength/session.js';
import { memoryStorage } from '../../src/strength/store.js';

const AT = 1_000_000;
function ask(ex, o = {}) {
  const storage = o.storage ?? memoryStorage();
  const g = { t: AT + 600000, said: [], changed: null, storage };
  g.q = new FeltAsk({ ex, storage, at: AT, kit, now: () => g.t, say: (l) => g.said.push(l), onPain: (c) => { g.changed = c; }, left: () => [{ ex: 'sl-rdl', weight: 15 }, { ex: 'reverse-crunch', weight: 0 }], ...o });
  return g;
}

test('the muscle it is for: said in three words, kept, and over', () => {
  const g = ask('db-hip-thrust');
  assert.deepEqual(g.q.view().options.map(([, l]) => l), ['Lower back', 'Glutes', 'Back of thighs', 'Front of thighs', 'Not sure']);
  assert.equal(g.q.tap('glutes'), '');
  assert.deepEqual([g.said, g.q.open], [["That's the one."], false]);
  assert.deepEqual(readFelt(g.storage), [{ at: AT, ex: 'db-hip-thrust', where: 'glutes' }]);
});

test('somewhere else: what to change next time, in the words the next lesson uses', () => {
  const g = ask('db-hip-thrust');
  g.q.hear('mostly the back of my thighs');
  assert.deepEqual(g.said, ['Hip thrust, next time: bring your feet closer.']);
  assert.equal(lastFelt(g.storage, 'db-hip-thrust').where, 'back-thigh');
});

test('heard: the longest place wins, an answer is only an answer, and the rest means what it always means', () => {
  for (const [ex, text, id] of [['db-hip-thrust', 'back of my thighs', 'back-thigh'], ['db-hip-thrust', 'front of my thighs', 'front-thigh'], ['db-hip-thrust', 'my lower back', 'low-back'], ['reverse-lunge', 'the back leg', 'back-leg'], ['reverse-lunge', 'my knee', 'knee'], ['calf-raise', 'in my calves', 'calf'], ['reverse-crunch', 'my hip flexors', 'hips']]) assert.equal(spotIn(ex, text)?.id, id, text);
  const { q } = ask('db-hip-thrust');
  for (const text of ['in my glutes', 'mostly the back of my thighs', 'um I think my butt', 'not sure', 'my hamstrings a little', 'skip']) assert.ok(q.mine(text), text);
  for (const text of ['ready', 'how long do I rest', 'make it 30', 'my glutes are the reason I bought this bench', 'my back is killing me stop', 'show me again']) assert.ok(!q.mine(text), text);
});

test('a joint: the pain question with the place filled in, one yes or no, and what is left of the day changed', () => {
  const g = ask('db-hip-thrust');
  assert.equal(g.q.tap('low-back'), 'When does your back hurt?');
  assert.deepEqual([g.q.open, questionOf({ hurt: g.q }).buttons.map(([, l]) => l)], [true, ['Any time I move it', 'Only with weight', "It doesn't hurt"]]);
  g.q.tap('yes');
  assert.deepEqual(g.changed.out, ['sl-rdl', 'reverse-crunch']);
  assert.match(g.said[0], /out today\. If it's still there tomorrow, get it looked at\./);
  assert.deepEqual(readBody(g.storage).hurt.map((h) => h.where), [{ back: 'move' }]);
  assert.deepEqual(readFelt(g.storage), [], 'a joint is never kept as a place they felt it');
  const h = ask('reverse-lunge');
  h.q.hear('my knee');
  h.q.hear('only with weight');
  assert.deepEqual(readBody(h.storage).hurt.map((x) => x.where), [{ legs: 'load' }], 'by voice');
  assert.deepEqual([h.changed.out, h.changed.less.map((it) => [it.ex, it.weight < 15])], [[], [['sl-rdl', true]]], 'the crunch has no weight to take off');
  assert.match(h.said[0], /^Lighter: single-leg r d l\. If/);
  const u = ask('reverse-lunge');
  u.q.hear('my knee');
  assert.equal(u.q.hear('the left side'), 'Any time you move, or only with weight?');
  assert.ok(u.q.open && u.q.mine('the left side') && !u.q.mine('can you tell me what the next lift is'));
  const n = ask('db-hip-thrust');
  n.q.tap('low-back');
  n.q.tap('not');
  assert.deepEqual([n.said, n.changed], [['Hip thrust, next time: stop flat like a table.'], null], 'no pain, but the back did the work: the same fix again');
  const c = ask('reverse-crunch');
  c.q.tap('low-back');
  c.q.tap('not');
  assert.deepEqual(c.said, ['Okay.']);
});

test('what hurt this morning was fitted this morning: the same answer again changes nothing twice', () => {
  const storage = memoryStorage();
  saveHurt(storage, AT, { back: 'load' });
  const g = ask('db-hip-thrust', { storage });
  g.q.tap('low-back');
  g.q.tap('no');
  assert.equal(g.changed, null);
});

test('no answer: gone by itself, and from then on only the first new lift of a day asks', () => {
  const g = ask('db-hip-thrust');
  g.t += WAIT_MS - 1;
  g.q.hearing(); // still being said
  g.t += WAIT_MS - 1;
  assert.equal(g.q.tick(), false);
  g.t += 1;
  assert.equal(g.q.tick(), true);
  assert.deepEqual([g.q.open, g.said, letGoBy(g.storage)], [false, [], true]);
  const p = ask('db-hip-thrust');
  p.q.tap('low-back');
  p.t += WAIT_MS;
  assert.equal(p.q.tick(), false, 'pain gets longer');
  p.t += PAIN_WAIT_MS;
  assert.equal(p.q.tick(), true);
});

/** The page's side of it, wound by hand: a day's lifts, each one done and taught. */
function friday(storage = memoryStorage(), asking = () => false) {
  const session = new Session(buildSteps(DAYS.l4b, { superset: false, kit }));
  const g = { t: AT, storage, session, busy: false, said: [], questions: [] };
  g.l = new Lessons({ session, sessions: [], storage, kit, at: AT, now: () => g.t, asking, voice: { say: (x, own) => g.said.push([x, Boolean(own)]), ask: (q) => g.questions.push(q), last: (x) => g.said.push([x, true]), free: () => !g.busy } });
  g.tick = (sec, clear = true) => { for (let k = 0; k < sec * 4; k++) { g.t += 250; g.l.events(session.tick(g.t)); g.l.tick(clear); } };
  g.done = () => { g.t += 40000; g.l.events(session.done(g.t)); };
  g.l.events(session.start(g.t));
  return g;
}

test('asked once, after the last set of a lift taught today, and never over another question', () => {
  const g = friday();
  g.l.seen.add('db-hip-thrust');
  for (let k = 0; k < 3; k++) { g.done(); g.tick(2); assert.equal(g.questions.length, 0, `after set ${k + 1} of 4`); g.l.events(g.session.skipRest(g.t)); }
  while (g.session.next?.ex === 'db-hip-thrust') { g.done(); g.l.events(g.session.skipRest(g.t)); }
  g.done();
  g.tick(23, false);
  assert.equal(g.questions.length, 0, 'something else is being asked');
  g.tick(1);
  assert.deepEqual([g.questions.length, g.questions[0].ex], [1, 'db-hip-thrust']);
  g.l.events(g.session.undo(g.t));
  assert.equal(g.questions[0].open, false, 'back to the set: it was not the last');
  assert.deepEqual(readFelt(g.storage), [], 'and nobody let it go by');
});

test('not after a lift they know, and not again today once one went by', () => {
  const g = friday();
  g.l.seen.add('db-hip-thrust').add('calf-raise');
  saveFelt(g.storage, { at: AT - 1, ex: 'calf-raise', where: null });
  const last = (ex) => { while (g.session.step.ex !== ex || g.session.next?.ex === ex) { g.done(); g.tick(1); g.questions.at(-1)?.close(); g.l.events(g.session.skipRest(g.t)); } g.done(); g.tick(22); };
  last('db-hip-thrust');
  assert.equal(g.questions.length, 1, 'the first of the day still asks');
  g.questions[0].close();
  g.l.events(g.session.skipRest(g.t));
  last('calf-raise');
  assert.equal(g.questions.length, 1);
  const known = friday();
  known.l.sessions = [7, 4].map((d) => ({ at: AT - d * 864e5, lifts: ON.map((ex) => ({ ex, done: 3 })) }));
  while (known.session.next?.ex === 'db-hip-thrust') { known.done(); known.l.events(known.session.skipRest(known.t)); }
  known.done();
  known.tick(2);
  assert.equal(known.questions.length, 0);
});

test('the 3D lifter\'s own lesson counts as seen once it has played, and stands still for a question about the lift before', () => {
  const g = friday();
  const rf = { t: 0, film: { ex: 'db-hip-thrust', sec: 20, solid: () => ({}) } };
  g.l.due = { ex: 'calf-raise', at: g.t };
  assert.equal(g.l.move(rf, 1), 0, 'the question goes first');
  g.l.due = null;
  g.l.question = { open: true };
  assert.equal(g.l.move(rf, 1), 0);
  assert.ok(g.l.need(rf) >= 20, 'and the rest is still long enough for all of it');
  g.l.question = null;
  assert.equal(g.l.need(rf), 0);
  rf.t = g.l.move(rf, 19);
  assert.equal(g.l.seen.has('db-hip-thrust'), false);
  rf.t = g.l.move(rf, 1);
  assert.equal(g.l.seen.has('db-hip-thrust'), true, 'so the flat lesson never says it again, and where they felt it is asked');
  assert.ok(g.l.move(rf, 1) > 20, 'the clean reps go on');
});

test('the picture stands still at a line until the voice is free, but never for good', () => {
  const g = friday();
  const rf = { t: 0, film: g.l.film({ ex: 'reverse-lunge', before: true, room: 90 }) };
  const at = rf.film.says[0].t;
  g.busy = true;
  for (let k = 0; k < 400 && rf.t < at - 0.2; k++) rf.t = g.l.move(rf, 0.1);
  for (let k = 0; k < 50; k++) rf.t = g.l.move(rf, 0.1);
  assert.ok(rf.t < at && !g.said.length, 'five seconds of somebody talking');
  g.busy = false;
  rf.t = g.l.move(rf, 0.1);
  assert.deepEqual(g.said, [['Not this: short step, front heel lifts.', false]]);
  assert.equal(g.l.line(rf, { ex: 'reverse-lunge' }).tone, 'wrong');
  g.busy = true;
  for (let k = 0; k < 600; k++) rf.t = g.l.move(rf, 0.1);
  assert.equal(g.said.length, 3, 'a voice that never stops does not hold the workout');
});

test('"show me again" while it plays begins at the mistake; the rest waits until it is over', () => {
  const g = friday();
  const rf = { t: 0, film: g.l.film({ ex: 'reverse-lunge', before: true, room: 90 }) };
  for (let k = 0; k < 160; k++) rf.t = g.l.move(rf, 0.1);
  assert.ok(g.l.need(rf) > 0);
  assert.equal(g.l.again(rf), true);
  assert.equal(rf.t, 0);
  for (let k = 0; k < 200; k++) rf.t = g.l.move(rf, 0.1);
  assert.deepEqual([g.l.again(rf), g.l.need(rf)], [false, 0], 'played through: asked for now, it is a look of its own');
  assert.equal(g.said.filter(([x]) => /^Not this/.test(x)).length, 2);
});

test('the question about the set just done has the screen first, for a few seconds or until it is answered', () => {
  let up = true;
  const g = friday(undefined, () => up);
  g.done();
  const rf = { t: 0, film: g.l.film({ ex: 'calf-raise', before: true, room: 18 }) };
  const first = rf.film.says[0].t;
  const go = () => { for (let k = 0; k < 300; k++) rf.t = g.l.move(rf, 0.1); };
  go();
  assert.ok(rf.t > first - 0.2 && rf.t < first, 'the figure goes over to the next lift, and waits there');
  assert.deepEqual([rf.said, g.l.on(rf)], [undefined, false]);
  up = false;
  g.t += 5000;
  go();
  assert.deepEqual([rf.said, g.l.on(rf)], [undefined, false], 'answered, and still landing: ten seconds after a warm-up');
  g.t += 6000;
  rf.t = g.l.move(rf, 0.1);
  assert.deepEqual([rf.said, g.l.on(rf)], [1, true]);
  up = true;
  g.t += 9000;
  assert.equal(g.l.on(rf), true);
});

test('they open the set just done to put it right: the lesson stands still and gives them the screen', () => {
  const g = friday();
  const rf = { t: 0, film: g.l.film({ ex: 'calf-raise', before: true, room: 18 }) };
  for (let k = 0; k < 20; k++) rf.t = g.l.move(rf, 0.1);
  const { t } = rf;
  g.l.fixing = () => true;
  assert.deepEqual([g.l.move(rf, 0.1), g.l.on(rf), g.l.need(rf) > 0], [t, false, true], 'and the rest is still long enough for all of it');
  g.l.fixing = () => false;
  assert.deepEqual([g.l.move(rf, 0.1) > t, g.l.on(rf)], [true, true]);
});

test('kept short, on this phone, and only what it says it is', () => {
  const storage = memoryStorage();
  saveHurt(storage, AT, { back: 'load' });
  assert.equal(saveFelt(storage, { at: AT, ex: 'db-hip-thrust', where: 'low-back' }), false, 'a joint');
  assert.equal(saveFelt(storage, { at: AT, ex: 'db-hip-thrust', where: 'nonsense' }), false);
  assert.equal(saveFelt(storage, { at: AT, ex: 'db-hip-thrust', where: 'glutes', note: 'x' }), true);
  assert.deepEqual(readFelt(storage), [{ at: AT, ex: 'db-hip-thrust', where: 'glutes' }]);
  assert.equal(readBody(storage).hurt.length, 1, 'beside what was there');
  saveFelt(storage, { at: AT + 61 * 864e5, ex: 'calf-raise', where: 'calf' });
  assert.equal(readFelt(storage).length, 1, 'old ones go');
  clearHurt(storage);
  assert.equal(readFelt(storage).length, 1);
  assert.equal(saveFelt({ getItem: () => null, setItem() { throw new Error('full'); } }, { at: AT, ex: 'calf-raise', where: 'calf' }), false);
  for (const l of Object.values(LESSONS)) assert.ok(l.felt.length >= 3);
});

test('Monday\'s lifts: the muscle the picture lights is a hit, the usual wrong place gets its cue', () => {
  const says = (ex, text) => { const g = ask(ex); g.q.hear(text); return g.said[0] ?? g.q.view()?.title; };
  for (const [ex, text, line] of [
    ['hammer-curl', 'top of my forearm', "That's the one."], ['hammer-curl', 'my forearms', "That's the one."], ['hammer-curl', 'my grip', 'Hammer curl, next time: hold it only as tight as needed.'],
    ['row', 'top of my shoulder', 'One-arm row, next time: shoulder away from your ear.'], ['cs-row', 'my neck', 'Chest-supported row, next time: shoulder away from your ear.'], ['row', 'my lats', "That's the one."],
    ['close-press', 'back of my arms', "That's the one."], ['close-press', 'my chest', 'Some of that is normal. Close-grip press, next time: keep your hands closer.'], ['close-press', 'my elbow', 'When do your arms hurt?'],
    ['lateral-raise', 'side of my shoulder', "That's the one."], ['lateral-raise', 'top of my shoulder', 'Lateral raise, next time: push the weights out, not up.'], ['lateral-raise', 'inside the joint', 'When do your shoulders hurt?'],
    ['rdl', 'my glutes', "That's the one."], ['rdl', 'my inner thigh', "That's the one."], ['rdl', 'front of my thighs', 'Romanian deadlift, next time: knees stay a little bent.'],
    ['split-squat', 'my back leg', 'Some of that is normal. Split squat, next time: push through your front heel.'],
  ]) assert.equal(says(ex, text), line, `${ex}: ${text}`);
});

test('bench felt in the shoulder, and it doesn\'t hurt: the one moment to say blades back and down', () => {
  const g = ask('db-bench');
  g.q.tap('shoulder');
  assert.equal(g.q.view().title, 'When do your shoulders hurt?');
  g.q.tap('not');
  assert.deepEqual(g.said, ['Bench press, next time: blades back and down.']);
});

test('close-grip press and lateral raise are asked about while new, with no lesson played', () => {
  const run = (ex, sessions = []) => {
    const l = new Lessons({ session: { steps: [{ ex, kind: 'work' }], i: 0 }, sessions, storage: memoryStorage(), kit, at: AT, now: () => AT, voice: {} });
    l.setOver({ kind: 'work', ex });
    return l.due?.ex ?? null;
  };
  const known = (ex) => [7, 4].map((d) => ({ at: AT - d * 864e5, lifts: [{ ex, done: 3 }] }));
  for (const ex of ['close-press', 'lateral-raise']) assert.deepEqual([run(ex), run(ex, known(ex))], [ex, null], ex);
  assert.equal(run('row'), null, 'a lift with a lesson asks only once that has played');
});
