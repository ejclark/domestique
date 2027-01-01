/**
 * A light day brings the usual weight back next time, and on a day something hurts it must not (ADR 0157). Nobody says that in the words a list
 * expects, so it goes the other way round: a tap or a plain order is a light day, and whatever is in doubt leaves the lower weight. Made-up lines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { heldToday, lastDone, liftUpdates, nextForWorkout } from '../../src/strength/progression.ts';
import { maybeHurt, plainOrder, saysLighter, saysNothing } from '../../src/strength/maybe-hurt.ts';
import { comingAim } from '../../src/strength/next-load.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { Session } from '../../src/strength/session.ts';
import { summarize } from '../../src/strength/summary.ts';
import { pendingFrom, saveHurt } from '../../src/strength/watch-save.ts';
import { says, gym } from '../strength/buddy-gym.ts';

const EX = 'db-bench', ITEMS = [
  { ex: EX, sets: 3, low: 8, high: 12, reps: 10, weight: 35, rir: [1, 2], last: 'hold' },
  { ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 35, rir: [1, 2], last: 'hold' },
];
type Gym = ReturnType<typeof gym>;
/** A workout that stands at its first set, nine seconds in. */
async function begun(more = {}) { const g = gym({ workout: { name: 'Pretend day', items: ITEMS }, warmup: false, key: null, ...more }); await g.wait(9); return g; }
/** What the next workout begins a lift at, when it was done at 30 to the end. */
const next = (g: Gym, ex = EX) => nextForWorkout(heldToday({ items: ITEMS }, g.session), [1, 2, 3].map((set) => ({ kind: 'work', ex, set, weight: 30, reps: 10, rir: 2 })), kit).find((n) => n.ex === ex).weight;
const say = async (g: Gym, ...lines: (string|[string, number])[]) => { for (const l of lines) { const [text, conf] = Array.isArray(l) ? l : [l, 0.95]; await g.say(text, { conf }); await g.wait(4); } };
const atRest = async (g: Gym) => { await g.say('ready'); await g.wait(30); await g.say('done'); await g.wait(12); assert.equal(g.session.phase, 'rest'); };
/** A tap on the minus of the weight to come, as the page does it. */
const minus = (g: Gym) => { const s = g.session, step = s.phase === 'rest' ? s.next : s.step; (g as unknown as {limits: {pickNext: (ex: string, lb: number) => void}}).limits.pickNext(step.ex, 30); };

test('Q: "Make it 30." Said plainly or tapped, it is a light day: the usual weight is back next time', async () => {
  for (const line of ['make it 30', 'make it 30 please', 'too heavy make it 30', "i'm tired make it 30", 'lets go down to 30 today', 'coach make it 30', '30 in each hand', 'use 30 for the bench press']) {
    const g = await begun(); await say(g, line);
    assert.equal(g.session.step.weight, 30, line);
    assert.equal(next(g), 35, line); assert.match(g.all(), /35 again next time/, line);
  }
  const tapped = await begun(); minus(tapped); await tapped.wait(4); assert.equal(tapped.session.step.weight, 30); assert.equal(next(tapped), 35);
  const rest = await begun(); await atRest(rest); await say(rest, 'lighter'); assert.equal(rest.session.next.weight, 30); assert.equal(next(rest), 35);
});

test('and it stays one through the talk of an ordinary workout', async () => {
  const g = await begun();
  await say(g, 'nothing hurts today', 'what is next', 'make it 30', 'where should my elbows be');
  const far = await begun(); await say(far, 'where should my elbows be'); await far.wait(200); await say(far, 'make it 30');
  assert.equal(next(far), 35, 'a question about form, minutes before');
  const usual = await begun(); await say(usual, 'make it 30', 'how many sets', 'ready'); await usual.wait(25); await say(usual, 'done', 'two left', 'more rest');
  assert.equal(next(usual), 35);
});

test('Q: "My shoulder is acting up, make it 30." In whatever words, in the same breath: the lower weight stays, and no other is promised', async () => {
  for (const line of ['my shoulder is acting up make it 30', 'my shoulder is being a jerk make it 30', 'make it 30 my elbow', "something's off make it 30", 'this one feels wrong make it 30', 'the left one is not happy make it 30', 'i slept funny make it 30', 'better make it 30', 'the doctor said careful make it 30', 'no it hurts make it 30', 'yeah no this hurts make it 30', 'this is no good make it 30', 'my grip is going make it 30', 'i need to rest this side make it 30']) {
    const g = await begun(); await say(g, line, 'make it 30');
    assert.equal(g.session.step.weight, 30, line);
    assert.equal(next(g), 30, line); assert.doesNotMatch(g.all(), /again next time/, line);
  }
});

test('said a few lines before or after, about the body at any time, or something vague close by; by voice and by tap', async () => {
  const before = await begun(); await say(before, 'my shoulder is acting up', 'how many sets', 'make it 30'); assert.equal(next(before), 30);
  const long = await begun(); await say(long, 'my shoulder is being a jerk'); await long.wait(600); await say(long, 'make it 30'); assert.equal(next(long), 30);
  const after = await begun(); await say(after, 'make it 30', 'how many sets', 'my shoulder is acting up'); assert.equal(next(after), 30);
  const late = await begun(); await say(late, 'make it 30'); await late.wait(600); await say(late, "my elbow didn't like that one"); assert.equal(next(late), 30);
  for (const vague of ['something feels off', "that's not right", 'my lat is cranky', "it's giving me trouble", 'i felt something pull', "i'm under the weather", 'i crashed my bike yesterday']) {
    const a = await begun(); await say(a, vague, 'make it 30'); assert.equal(next(a), 30, `${vague}, then`);
    const b = await begun(); await say(b, 'make it 30', vague); assert.equal(next(b), 30, `then ${vague}`);
    const c = await begun(); await say(c, vague); minus(c); await c.wait(1); assert.equal(c.session.step.weight, 30); assert.equal(next(c), 30, `${vague}, and a tap`);
    const d = await begun(); minus(d); await d.wait(1); await say(d, vague); assert.equal(next(d), 30, `a tap, and ${vague}`);
  }
});

test('a line only half heard could have held the reason', async () => {
  const same = await begun(); await say(same, ['make it 30', 0.5]); assert.equal(same.session.step.weight, 30); assert.equal(next(same), 30);
  const near = await begun(); await say(near, ['shouldn t acting', 0.3], 'make it 30'); assert.equal(next(near), 30, 'the line before it');
  const unknown = await begun(); await say(unknown, ['make it 30', 0]); assert.equal(next(unknown), 35, 'a browser that never says how sure it is');
});

test('Claude takes what is no order: a weight it lowers stays', async () => {
  const g = await begun({ key: 'k', reply: () => says('Going lighter.', { weight: 'lighter' }) }); await atRest(g);
  await say(g, 'this one is a real struggle for me right now'); await g.wait(5);
  assert.ok(g.calls.length, 'it was asked'); assert.equal(g.session.next.weight, 30); assert.equal(next(g), 30);
});

test('Q: "Make it 30", and then the set as ever. What a workout runs on says nothing against the light day', async () => {
  const g = await begun(); await say(g, 'make it 30', "okay, weights are loaded, let's do this"); await g.wait(30);
  await say(g, 'got ten, that is the set', 'how long do I rest', 'more rest please', 'thanks coach', "okay I'm ready to go again");
  assert.equal(next(g), 35);
  for (const t of ["i could only do 8 so that's the set", 'switched the plates, ready when you are', 'lets start the next one', 'one more set', 'i need water']) assert.ok(saysNothing(t), t);
  for (const t of ['it went on that last one', 'i had to stop', 'that one is not good', 'it is not right', 'it gave out on the last one']) assert.ok(!saysNothing(t), t);
});

test('a "yes" to Claude\'s "want to go lighter?" says nothing of why', async () => {
  let turn = 0;
  const g = await begun({ key: 'k', reply: () => (turn++ ? says('Going lighter.', { weight: 'lighter' }) : says('Want to go lighter?')) }); await atRest(g);
  await say(g, 'this is giving me trouble'); await g.wait(5); await say(g, 'yes'); await g.wait(5);
  if (g.session.next.weight === 30) assert.equal(next(g), 30);
  assert.equal(saysLighter('yes'), false); assert.equal(saysLighter('make it 30'), true);
});

test('the page closed and opened again in between forgets neither the remark nor the weight that went down', async () => {
  for (const [first, then] of [['make it 30', 'something feels off'], ['something feels off', 'make it 30']]) {
    const g = await begun(); await atRest(g); await say(g, first);
    const kept = Session.restore(JSON.parse(JSON.stringify(g.session.snapshot())), { now: g.now(), savedAt: g.now() });
    g.b.session = kept; (g as unknown as {limits: {session: Session}}).limits.session = kept; g.session = kept;
    Object.assign(g.b, { weighed: null }); await g.wait(1); await say(g, then);
    assert.equal(g.session.next.weight, 30); assert.equal(next(g), 30, `${first}, reload, ${then}`);
  }
});

test('Q: "I did the bench light this morning. Tonight my shoulder hurts." The bench stays lighter, though it isn\'t in the second go', () => {
  const lifts = { [EX]: { weight: 35, reps: 10, guess: false, last: 'light' }, curl: { weight: 15, last: 'light' } }, row = [1, 2, 3].map((set) => ({ kind: 'work', ex: 'row', set, weight: 35, reps: 10, rir: 2 }));
  const earlier = lastDone([{ log: [{ ex: EX, kind: 'work', weight: 35 }, { ex: EX, kind: 'work', weight: 30 }] }, {}]), go = (sore: boolean) => { const w = { ...heldToday({ items: [ITEMS[1]] }, { steps: [], log: row as {cut?: string}[], sore }), earlier }; return liftUpdates(w, nextForWorkout(w, row, kit), lifts); };
  assert.deepEqual(go(true)[EX], { weight: 30, day: 0, last: 'hold' });
  assert.equal(go(true).curl, undefined, 'a light day of last week is over'); assert.equal(go(false)[EX], undefined);
});

test('a doubt about one lift says nothing of another; what hurts says it of all', async () => {
  const one = await begun(); await say(one, 'this one feels wrong make it 30'); assert.deepEqual([next(one), next(one, 'row')], [30, 35]);
  const all = await begun(); await say(all, 'my shoulder is acting up'); assert.deepEqual([next(all), next(all, 'row')], [30, 30]);
});

test('Q: "That was a good one. My shoulder was acting up on the bench, though." Told on the finish page, what was to come back is taken back, in the saved numbers too', async () => {
  for (const [line, weight] of [['my shoulder was acting up on the bench', 30], ['something felt off on the bench', 30], ['it was giving me trouble', 30], ['my rotator cuff was talking to me', 30], ['more rest between sets', 35]] as [string, number][]) {
    const store = new StrengthStore({ ...memoryStorage(), length: 0, clear() {}, key: () => null }, 1), before = { [EX]: { weight: 35, reps: 10, guess: false, last: 'hold' } };
    store.setLifts(before);
    const g = await begun(), log = [1, 2, 3].map((set) => ({ kind: 'work', ex: EX, set, weight: 30, reps: 10, rir: 2 })), workout = { name: 'Pretend day', items: ITEMS };
    const sum = summarize(workout, log, kit, { startedAt: 5, endedAt: 9, setsPlanned: 3 }), was = { ...store.lifts };
    store.addSession({ dayId: 'u4a', at: 5, setsDone: 3, lifts: [] }, liftUpdates(workout, nextForWorkout(workout, log, kit), was));
    assert.equal(store.lifts[EX].weight, 35);
    const p = pendingFrom({ session: { startedAt: 5, endedAt: 9, log }, workout, sum, before: was, after: store.lifts });
    let shown = null;
    g.b.closing(); g.b.finished('Done.', { rate: () => ({ kept: true }), rated: () => true, hurt: () => { shown = saveHurt(store, p); } } as never);
    g.session.phase = 'done'; await g.wait(8); g.b.mode = 'wrap'; await say(g, line);
    assert.deepEqual([store.lifts[EX].weight, store.lifts[EX].last], [weight, weight === 30 ? 'hold' : 'light'], line);
    if (weight === 30) assert.doesNotMatch(shown.sum.lifts[0].nextText, /Back to|light/, 'and the page says the same');
  }
});

test('the words themselves: an order, something wrong, a part of the body', () => {
  for (const t of ['make it thirty', 'lighter please', 'take five off', 'thirty five is too heavy', 'down to 22 and a half', 'use 20s for the shoulder press', 'hammer curls at 15']) assert.ok(plainOrder(t), t);
  for (const t of ['my wrist', 'it pinches make it 30', 'make it 30 because reasons', 'acting up make it 30']) assert.ok(!plainOrder(t), t);
  for (const t of ['my knee is grumpy', 'that hurts', 'i feel dizzy', 'is it normal that my shoulder clicks']) assert.ok(maybeHurt(t), t);
  for (const t of ['shoulder press next', 'nothing hurts', '20 in each hand', "i'm tired", 'where do my elbows go', 'his arms look odd']) assert.ok(!maybeHurt(t), t);
  for (const t of ['is my shoulder supposed to do that', 'why does my elbow do that every time', 'can my shoulder take a break', 'i had surgery last year', 'i crashed my bike yesterday', 'my lat is cranky', "i'm under the weather"]) assert.ok(maybeHurt(t), t);
  for (const t of ['feels weird', 'that was awkward', "it's giving me trouble", 'i crashed my bike yesterday', 'that kills']) assert.ok(!saysNothing(t), t);
  for (const t of ['not bad', "what's next", 'more rest', 'where do my elbows go', 'the music is too loud', 'two left', 'done', 'how many sets']) assert.ok(saysNothing(t), t);
});
