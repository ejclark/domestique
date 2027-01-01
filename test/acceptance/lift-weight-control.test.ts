/**
 * Someone new opens the lifting page and most of its starting weights are wrong for them. They see how to change one, change it a little
 * or a lot, and it stays. Eric, Dec 29: "The option to change weights is not apparent in the ui"; "A new user to the app is going to
 * have to adjust weights". The whole page, on a phone with nothing saved; what is seen of it: tools/e2e/lift-weights.mts. Made-up numbers.
 */
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { KEY } from '../../src/strength/store.ts';
import { byId, nothingHurts, storage } from '../strength/page-dom.ts';
import { tileWeight } from '../../src/strength/tile-weight.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { comingAim, loadAim, putOn } from '../../src/strength/next-load.ts';
import { gym } from '../strength/buddy-gym.ts';
import { EASY, resolveDay } from '../../src/strength/program.ts';
import { numbersOf } from '../../src/strength/build-up.ts';
import { StrengthStore } from '../../src/strength/store.ts';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.ts';

mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.parse('2026-01-05T10:00:00') });
await import('../../src/strength/main.ts');
const saved = () => JSON.parse(storage.get(KEY)).lifts;
const cards = () => byId.plan.all().filter((e) => e.className === 'st-lift-card');
const card = (name) => cards().find((c) => c.all().some((e) => e.className === 'st-tile-name' && e.textContent.includes(name)));
/** What can be pressed on a lift, as it stands. */
const on = (name) => {
  const all = card(name).all(), b = (label) => all.find((e) => e.tagName === 'BUTTON' && e.attrs['aria-label']?.startsWith(label));
  return { less: b('Lighter'), more: b('Heavier'), pick: all.find((e) => e.tagName === 'SELECT'), number: all.find((e) => e.className === 'st-lbs-n')?.children[0].textContent, note: all.find((e) => e.className.includes('st-note'))?.textContent ?? '', dose: all.find((e) => e.className === 'st-tile-dose')?.textContent };
};

test('Q: "Can I change that?" Every weight has its − and + standing there before anything is tapped, and sets and reps stay beside it', () => {
  const weighted = cards().filter((c) => !/no weight|medium|light band|heavy/.test(c.textContent));
  assert.ok(weighted.length >= 6);
  for (const c of weighted) {
    assert.deepEqual(c.all().filter((e) => e.tagName === 'BUTTON' && /^(Lighter|Heavier)/.test(e.attrs['aria-label'] ?? '')).map((e) => e.textContent), ['−', '+'], c.textContent);
    assert.equal(c.all().filter((e) => e.tagName === 'SELECT').length, 1);
    assert.match(c.all().find((e) => e.className === 'st-tile-dose').textContent, /^\d × \d+/);
  }
});

test('Q: "25 felt too light." A little more is one tap, and what it was stands beside it; the way back is one tap too, and a guess is a guess again', () => {
  assert.equal(on('Bench press').number, '20');
  on('Bench press').more.click();
  assert.deepEqual([on('Bench press').number, on('Bench press').note, on('Bench press').dose], ['22.5', 'was 20', '3 × 10']);
  assert.deepEqual([saved()['db-bench'].weight, saved()['db-bench'].guess], [22.5, false], 'kept at once');
  on('Bench press').less.click();
  assert.deepEqual([on('Bench press').number, on('Bench press').note, saved()['db-bench'].guess], ['20', '', true], 'a tap by mistake costs nothing');
});

test('Q: "I press 50s." However far, it is one pick from what the kit can set, with no question for someone we know nothing about', () => {
  const { pick } = on('Bench press');
  assert.deepEqual([pick.children[0].textContent, pick.children.at(-1).textContent], ['5 lb', '52.5 lb']);
  pick.value = '50'; pick.change();
  assert.deepEqual([on('Bench press').number, on('Bench press').note, saved()['db-bench'].weight], ['50', 'was 20', 50]);
  assert.equal(on('One-arm row').number, '20', 'the others stay');
});

test('Q: "Does it stick?" The workout begins at that weight', () => {
  byId.start.click();
  mock.timers.tick(1000);
  const light = byId['ask-box'].all().find((e) => e.tagName === 'BUTTON' && /start|not now/i.test(e.textContent));
  if (light) { light.click(); mock.timers.tick(1000); }
  byId['usual-light']?.click?.(); mock.timers.tick(1000);
  nothingHurts(mock); mock.timers.tick(1000);
  const items = JSON.parse(storage.get(KEY)).lifts;
  assert.equal(items['db-bench'].weight, 50, 'Start asks what they usually lift, and leaves what they set');
});

test('Q: "It starts me far too light. Where do I set mine?" Before the first set, and in the rest before a lift not done yet today, its weight stands there: any other is one pick, and the warm-up follows', () => {
  const pick = byId['load-pick'], number = () => pick.all().find((e) => e.className === 'st-lbs-n').children[0].textContent;
  const list = () => pick.all().find((e) => e.tagName === 'SELECT'), to = (lb) => { const l = list(); l.value = String(lb); l.change(); mock.timers.tick(1000); };
  assert.deepEqual([byId.live.dataset.screen, pick.hidden, number()], ['ready', false, '10'], 'before the first set: the weight itself, though a lighter one goes first');
  assert.match(pick.textContent, /5 to warm up/);
  to(45); assert.equal(number(), '45'); assert.match(byId.target.textContent, /22\.5 lb/, 'the warm-up goes with it');
  to(15); assert.match(byId.target.textContent, /× 7\.5 lb/);
  for (let n = 0; n < 60 && !(byId.live.dataset.screen === 'rest' && list()?.attrs['aria-label'].includes('one-arm row')); n += 1) { (byId.live.dataset.screen === 'rest' ? byId.skip : byId.done).click(); mock.timers.tick(1000); if (byId.live.dataset.screen === 'set') mock.timers.tick(30000); }
  assert.equal(number(), '20', "the app's guess");
  to(45); assert.equal(number(), '45', 'no question for someone we know nothing about'); assert.match(byId.next.textContent, /45 lb/, 'and what to get says so');
  to(10); assert.equal(number(), '10'); assert.match(byId.next.textContent, /10 lb/);
  to(45); byId['ask-box'].all().find((e) => e.tagName === 'BUTTON' && /45 anyway/.test(e.textContent)).click(); mock.timers.tick(1000);
  assert.equal(number(), '45', '10 straight to 45: asked once, now that 10 is their own number');
});

test('Q: "That was light. Where do I change it?" After a set the weight stands in the rest with its − and +, without saying first how many more there were, and a tap on it is the next set', () => {
  const work = () => byId.live.dataset.screen === 'rest' && byId['set-was'].textContent.includes('45 lb') && /split squat/.test(byId['load-pick'].all().find((e) => e.tagName === 'SELECT')?.attrs['aria-label'] ?? '');
  for (let n = 0; n < 40 && !work(); n += 1) { (byId.live.dataset.screen === 'rest' ? byId.skip : byId.done).click(); mock.timers.tick(1000); if (byId.live.dataset.screen === 'set') mock.timers.tick(30000); }
  assert.ok(work(), `the first set at the weight they set: ${byId['set-was'].textContent}`);
  assert.equal(byId.ask.hidden, true, 'nothing was asked: the weight is no guess');
  const pick = byId['load-pick'], ways = () => pick.all().filter((e) => e.tagName === 'BUTTON');
  assert.deepEqual([pick.hidden, ...ways().map((b) => b.attrs['aria-label'])], [false, 'Lighter: split squat', 'Heavier: split squat']);
  ways()[0].click(); mock.timers.tick(1000);
  assert.match(pick.textContent, /12.5lb each/); assert.doesNotMatch(pick.textContent, /after this/, 'it is the lift that comes: the one on the screen');
});

test('A big step for someone who has lifted it is named before it is taken: + again or the button takes it, and it is asked once, not at every step after', () => {
  const it = { ex: 'row', weight: 20, sets: 3, low: 8, high: 12, reps: 10, last: 'hold' }, kept = [];
  const w = tileWeight({ save: (ex, lb) => { it.weight = lb; kept.push(lb); }, draw: () => {} });
  const of = () => w.of(it, { kit, history: () => ({ best: { row: 20 } }) });
  of().set(50); assert.deepEqual([kept, of().ask?.line, of().ask?.yes], [[], '50 is a big step', 'Use 50'], 'the number stays until they say so');
  of().ask.take(); assert.deepEqual([kept, of().ask, of().was], [[50], null, 'was 20']);
  of().up(); assert.deepEqual([kept, of().ask], [[50, 52.5], null], 'the next step is a small one from there');
  of().set(20); assert.equal(of().was, '');
  of().set(50); of().set(20); assert.equal(of().ask, null, 'picked the old one: the question is gone');
  w.forget(); assert.equal(of().was, '');
});

/** Someone new does the first bench set at the app's guess with plenty left, then says what they really press. */
async function firstBench(say) {
  const workout = resolveDay(EASY, { kit }), g = gym({ workout, warmup: false, key: null }), s = g.session;
  for (let n = 0; n < 60 && !(s.phase === 'rest' && s.log.at(-1)?.ex === 'db-bench' && s.log.at(-1).rir != null); n += 1) {
    if (s.phase === 'ready') await g.say('ready');
    else if (s.phase === 'set') { await g.wait(20); await g.say('done'); } else if (s.pending !== null) { await g.wait(3); await g.say('four left'); } else await g.say('ready');
    await g.wait(1);
  }
  const row = s.log.at(-1);
  assert.deepEqual([row.ex, row.weight], ['db-bench', 20]);
  await say(g, row);
  await g.wait(3);
  return { s, workout, left: s.steps.slice(s.i + 1).filter((x) => x.ex === 'db-bench').map((x) => x.weight) };
}

test('Q: "Way too light!" After one set, 50 is one pick for every set that is left, the same as saying it, and it is where next time starts', async () => {
  const byTap = await firstBench((g, row) => loadAim(g.session, row, kit, (lb) => g.limits.pick(row, lb)).set(50));
  const byVoice = await firstBench((g) => g.say('make it 50'));
  assert.ok(byTap.left.length >= 1 && byTap.left.every((w) => w === 50), byTap.left.join());
  assert.deepEqual(byTap.left, byVoice.left, 'by voice and by tap');
  const { s, workout } = byTap;
  s.log.push(...byTap.left.map((weight, k) => ({ kind: 'work', ex: 'db-bench', set: k + 2, reps: 10, weight, rir: 2, load: 'each' })));
  const next = resolveDay(EASY, { kit, lifts: liftUpdates(workout, nextForWorkout(workout, s.log, kit), {}) }).items.find((i) => i.ex === 'db-bench');
  assert.ok(next.weight >= 50, `the next workout starts at ${next.weight}`);
});

test('Q: "I set 45. Why does it say 30?" What they set is what stands there, on every day, also the light one, whatever they said they usually lift', () => {
  const kept = new Map(), store = new StrengthStore({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) });
  store.setUsual({ row: 40, 'db-bench': 50 });
  const at = (day, ex) => resolveDay(day, { kit, ...numbersOf(store.data) }).items.find((i) => i.ex === ex);
  assert.ok(at(EASY, 'row').weight < 40, 'light on purpose until they say otherwise');
  for (const ex of ['row', 'db-bench']) for (const lb of [45, 30, 12.5]) {
    const w = tileWeight({ save: (id, weight, guess) => store.setLifts({ [id]: { weight, guess, own: !guess } }), draw: () => {} });
    const aim = () => w.of(at(EASY, ex), { kit, history: () => ({ best: {} }) });
    aim().set(lb); aim().ask?.take();
    assert.deepEqual([EASY, 'f3a', 'u4a'].map((day) => at(day, ex).weight), [lb, lb, lb], `${ex} at ${lb}`);
  }
  store.setUsual({ row: 40 });
  assert.equal(at('f3a', 'row').weight, 40, 'said again later: the newest word');
});

test('Q: "It hurts, so it is light today. Can I still raise it by mistake?" No tap gets past what the voice holds: no step, not on the list, and a pick does nothing', async () => {
  const held = await firstBench(async (g, row) => {
    g.session.steps = g.session.steps.map((x) => (x.ex === 'db-bench' ? { ...x, light: true, asIs: true } : x));
    const aim = loadAim(g.session, row, kit, (lb) => g.limits.pick(row, lb));
    assert.deepEqual([aim.up, aim.weights.at(-1)], [null, 20]);
    aim.set(30); g.limits.pick(row, 30);
    aim.down(); loadAim(g.session, row, kit, (lb) => g.limits.pick(row, lb)).set(20); // lighter is always theirs, and so is the way back
  });
  assert.ok(held.left.length >= 1 && held.left.every((w) => w === 20), held.left.join());
});

test('Q: "It is a light day and I want more." A pick asks what the voice asks', async () => {
  const lightly = (g) => { g.session.steps = g.session.steps.map((x) => (x.ex === 'db-bench' ? { ...x, light: true, guess: false } : x)); };
  let tap = null, voice = null;
  await firstBench((g, row) => { lightly(g); tap = g.limits.pick(row, 22.5); });
  await firstBench(async (g) => { lightly(g); await g.say('make it 22 and a half'); voice = g.limits.open?.line ?? null; });
  assert.ok(voice, 'the voice asks'); assert.equal(tap, voice);
});

test('Q: "I said 4 more. Why can\'t I press +?" On a light day too + is there, and asks what the voice asks; answered or not, before the answer or after', async () => {
  const seen = [];
  for (const rir of [4, null]) await firstBench((g, row) => {
    g.session.steps = g.session.steps.map((x) => (x.ex === 'db-bench' ? { ...x, light: true, guess: false } : x));
    row.rir = rir;
    const aim = () => loadAim(g.session, row, kit, (lb) => g.limits.pick(row, lb));
    aim().up(); seen.push([g.limits.open?.line, aim().weight]);
    g.limits.take('anyway'); seen.push(aim().weight);
    if (rir == null) { row.rir = 4; g.limits.follow(row); seen.push(aim().weight); }
  });
  assert.match(seen[0][0], /next time/); assert.deepEqual(seen, [[seen[0][0], 20], 22.5, [seen[0][0], 20], 22.5, 22.5], 'and an answer after it leaves what they picked');
});

test('At the end of the gear there is no step further, and picking what already stands there changes nothing', async () => {
  await firstBench((g, row) => {
    const took = [], aim = () => loadAim(g.session, row, kit, (lb) => { took.push(lb); g.limits.pick(row, lb); });
    aim().set(5); assert.deepEqual([aim().down, typeof aim().up], [null, 'function']);
    aim().set(5); assert.deepEqual(took, [5]);
    aim().set(aim().weights.at(-1)); assert.equal(aim().up, null);
  });
});

test('Q: "50, and how many?" A jump aims for the low end of the plan, never for one rep, by tap as by voice', async () => {
  const reps = (g) => g.session.steps.slice(g.session.i + 1).find((x) => x.ex === 'db-bench' && x.kind === 'work');
  let tap, shown, voice;
  await firstBench((g, row) => { const aim = () => loadAim(g.session, row, kit, (lb) => g.limits.pick(row, lb)); aim().set(50); tap = reps(g); shown = aim().reps; });
  await firstBench(async (g) => { await g.say('make it 50'); voice = reps(g); });
  assert.deepEqual([tap.weight, tap.reps], [voice.weight, voice.reps]);
  assert.equal(shown, tap.reps, 'the number under it is the one it goes for'); assert.ok(tap.reps >= 6);
});

test('Q: "I only told it my bench. Why did the row change?" Telling one lift leaves what they set for another', () => {
  const store = new StrengthStore({ getItem: () => null, setItem: () => {}, removeItem: () => {} });
  store.setUsual({ row: 40 }); store.setLifts({ row: { weight: 45, guess: false, own: true } });
  store.setUsual({ row: 40, 'db-bench': 50 }, 1, { 'db-bench': 50 });
  assert.equal(resolveDay(EASY, { kit, ...numbersOf(store.data) }).items.find((i) => i.ex === 'row').weight, 45);
});

/** The coach's own workout, taken by "ready" and "done" to a moment. */
async function until(moment, { day = 'u4a' }: { day?: string } = {}) {
  const g = gym({ workout: resolveDay(day, { kit }), superset: true, warmup: true, key: null }), s = g.session;
  for (let n = 0; n < 80 && !moment(s); n += 1) {
    if (s.phase === 'ready') await g.say('ready');
    else if (s.phase === 'set') { await g.wait(20); await g.say('done'); } else await g.say('ready');
    await g.wait(1);
  }
  assert.ok(moment(s), `never there: ${s.phase}`);
  return { g, s, aim: () => comingAim(s, kit, (ex, lb) => g.limits.pickNext(ex, lb)) };
}
const coming = (s) => (['ready', 'set'].includes(s.phase) ? s.step : s.next);
const bench = (s) => s.steps.slice(['ready', 'set'].includes(s.phase) ? s.i : s.i + 1).filter((x) => x.ex === 'db-bench');

test('Q: "Can I change it NOW?" At every moment of a workout, the lift that comes, or the one under way, can be set to any weight the kit has, 10 straight to 45', async () => {
  const moments = {
    'before the first set': (s) => s.phase === 'ready' && coming(s).load !== 'body',
    'in a warm-up': (s) => s.phase === 'set' && s.step.kind === 'warmup',
    'after a warm-up': (s) => s.phase === 'rest' && s.log.at(-1).kind === 'warmup' && s.next.kind === 'warmup',
    'after the last warm-up': (s) => s.phase === 'rest' && s.log.at(-1).kind === 'warmup' && s.next.kind === 'work',
    'in the first set': (s) => s.phase === 'set' && s.step.kind === 'work' && s.step.load !== 'body',
    'before a lift not done yet today': (s) => s.phase === 'rest' && s.next.kind === 'work' && s.next.load !== 'body' && s.log.length && !s.log.some((r) => r.ex === s.next.ex),
    'between its sets': (s) => s.phase === 'rest' && s.next.kind === 'work' && s.next.load !== 'body' && s.log.some((r) => r.ex === s.next.ex && r.kind === 'work'),
  };
  for (const [when, moment] of Object.entries(moments)) {
    const { s, g, aim } = await until(moment);
    const ex = coming(s).ex;
    assert.equal(aim()?.id, ex, `${when}: the one on the screen`);
    aim().set(10); if (g.limits.open) g.limits.take('anyway');
    assert.equal(aim().weight, 10, when);
    aim().set(45); if (g.limits.open) g.limits.take('anyway');
    assert.equal(aim().weight, 45, `${when}: 10 straight to 45`);
    const left = s.steps.slice(s.phase === 'ready' ? s.i : s.i + 1).filter((x) => x.ex === ex);
    assert.ok(left.filter((x) => x.kind === 'work').every((x) => x.weight === 45), `${when}: every set still to come`);
    assert.ok(left.filter((x) => x.kind === 'warmup').every((x) => x.weight >= 20 && x.weight < 45), `${when}: and the warm-up follows: ${left.map((x) => x.weight)}`);
  }
});

/** The rest before a lift's next set, its last one rated. */
async function rated(rir = 'two left', o = {}) {
  const r = await until((s) => s.phase === 'rest' && s.next.kind === 'work' && s.log.at(-1).kind === 'work' && s.log.at(-1).ex === s.next.ex && s.next.load !== 'body', o);
  await r.g.say(rir); await r.g.wait(1);
  return r;
}

test('A tap in a set leaves that set alone, so what is written down is what was lifted, and says that it is for the next one', async () => {
  const { s, g, aim } = await until((x) => x.phase === 'set' && x.step.kind === 'work' && x.step.load !== 'body');
  const [ex, was] = [s.step.ex, s.step.weight];
  assert.equal(aim().from, 'next');
  aim().down();
  assert.equal(s.step.weight, was);
  assert.ok(s.steps.slice(s.i + 1).filter((x) => x.ex === ex && x.kind === 'work').every((x) => x.weight < was));
  await g.wait(20); await g.say('done');
  assert.equal(s.log.at(-1).weight, was);
});

test('What they picked during a set stays when they answer how many more they had', async () => {
  for (const [to, id] of [[10, 'r0'], [15, 'r3'], [25, 'r2']]) {
    const g = gym({ workout: { name: 'One lift', items: [{ ex: 'curl', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] } }), s = g.session;
    await g.wait(3); await g.say('ready');
    for (let k = 0; k < 60 && s.phase !== 'set'; k += 1) await g.wait(1);
    await g.wait(25);
    g.limits.pickNext('curl', to); if (g.limits.open) g.limits.take('anyway');
    await g.wait(30); await g.say('done'); await g.wait(2);
    assert.ok(g.buddy.tapped(id), 'asked at once');
    if (g.limits.open) g.limits.take('no');
    assert.deepEqual([s.log[0].weight, ...s.steps.slice(1).map((x) => x.weight)], [20, to, to]);
  }
});

test('In a pair each lift keeps the weight picked for it, and an answer goes to the lift the question names', async () => {
  const items = ['curl', 'row'].map((ex) => ({ ex, sets: 3, low: 8, high: 12, reps: 10, weight: 20 }));
  const g = gym({ workout: { name: 'A pair', items }, superset: true }), s = g.session, rows = () => s.log.filter((r) => r.kind === 'work');
  const set = async () => { for (let k = 0; k < 90 && s.phase !== 'set'; k += 1) { await g.wait(3); if (k > 12 || s.phase === 'ready') await g.say('ready'); } await g.wait(50); await g.say('done'); await g.wait(3); };
  while (rows().length < 2) await set();
  g.limits.pickNext('curl', 15); g.limits.pickNext('row', 10);
  assert.match(g.buddy.view().ask.line, /row/i, 'the one just done first');
  await g.say('two left'); await g.wait(5); // sooner, and it would put the two right: the coach has asked about the curl by now
  assert.deepEqual(rows().map((r) => r.rir), [null, 2]);
  assert.match(g.buddy.view().ask.line, /curl/i);
  await g.say('three left'); await g.wait(2);
  assert.deepEqual(rows().map((r) => r.rir), [3, 2]);
  const next = (ex) => s.steps.slice(s.i + 1).find((x) => x.ex === ex && x.kind === 'work').weight;
  assert.deepEqual([next('curl'), next('row')], [15, 10]);
});

test('Another weight tapped over a question about one is a no to it: its answers never put on what was left behind', async () => {
  const { g, aim } = await until((x) => x.phase === 'ready' && coming(x).load !== 'body');
  const was = aim().weight;
  aim().set(was - 5); aim().set(50);
  assert.ok(g.limits.open, 'a big jump from a number of their own');
  aim().set(was - 10);
  assert.deepEqual([g.limits.open, aim().weight, g.session.limits.at(-1).took], [null, was - 10, 'no']);
});

test('Down is never questioned, also after a jump they took anyway', async () => {
  const { g, aim } = await rated();
  aim().set(45); if (g.limits.open) g.limits.take('anyway');
  assert.equal(aim().weight, 45);
  aim().set(40);
  assert.deepEqual([g.limits.open, aim().weight], [null, 40]);
});

test('A tap by mistake costs nothing: back at the weight of the day it is a guess again, and no raise is counted', async () => {
  const { s, aim } = await until((x) => x.phase === 'ready' && coming(x).load !== 'body');
  const was = aim().weight, { ex } = s.step, plain = () => s.steps.filter((x) => x.ex === ex && x.kind === 'work').every((x) => x.guess && !x.told);
  aim().up(); assert.deepEqual([plain(), s.raised.has(ex)], [false, true]);
  aim().down(); assert.deepEqual([aim().weight, plain(), s.raised.has(ex)], [was, true, false]);
});

test('In a pair the rest is about the lift that comes: "too heavy?" is only asked of the lift just done', async () => {
  const at = async (same) => (await until((x) => x.phase === 'rest' && x.next.kind === 'work' && x.next.load !== 'body' && x.log.some((r) => r.ex === x.next.ex && r.kind === 'work') && (x.log.at(-1).ex === x.next.ex) === same)).aim().fresh;
  assert.deepEqual([await at(true), await at(false)], [false, true]);
});

test('What starts to hurt in a workout is held light from then on: a tap goes down and back, never over it, and the voice says so', async () => {
  const { s, g, aim } = await until((x) => x.phase === 'rest' && x.next.kind === 'work' && x.next.load !== 'body' && !x.log.some((r) => r.ex === x.next.ex));
  const { ex, weight } = s.next, light = weight - 5;
  s.holdLight([{ ex, weight: light }]);
  assert.deepEqual([aim().weight, aim().up, aim().weights.at(-1)], [light, null, light]);
  aim().down(); assert.ok(aim().weight < light); aim().set(light); assert.equal(aim().weight, light, 'a tap by mistake can be taken back');
  assert.equal(g.limits.pickNext(ex, weight), null); assert.equal(aim().weight, light);
  await g.say(`make it ${weight}`); assert.equal(s.next.weight, light);
});

test('A warm-up is never heavier than the sets it is for, also the fixed one of an easy day, and it comes back with the weight', () => {
  const s = gym({ workout: resolveDay('easy', { kit }), warmup: true, key: null }).session, warm = s.steps.find((x) => x.fixed), of = () => s.steps.find((x) => x.fixed)?.weight;
  assert.ok(warm, 'this day has one');
  putOn(s, warm.ex, 5, kit, { tap: true }); assert.ok(of() <= 5);
  putOn(s, warm.ex, warm.weight + 5, kit, { tap: true }); assert.equal(of(), warm.weight);
});

test('By tap it is what the voice does: the same weights, warm-ups included, before the first set', async () => {
  const first = (s) => s.phase === 'ready' && coming(s).load !== 'body';
  const tap = await until(first), voice = await until(first);
  tap.aim().set(45); await voice.g.say(`make it 45`);
  const of = ({ s }) => s.steps.filter((x) => x.ex === s.step.ex).map((x) => [x.kind, x.weight, x.told ?? false]);
  assert.deepEqual(of(tap), of(voice));
});

test('A lift held light for what hurts can go down before its first set, never up; a lift with no weight has no control', async () => {
  const { s, g, aim } = await until((x) => x.phase === 'ready' && coming(x).load !== 'body');
  const at = bench(s).at(-1)?.weight ?? aim().weight;
  s.steps = s.steps.map((x) => ({ ...x, asIs: true }));
  assert.equal(aim().up, null); assert.equal(g.limits.pickNext(s.step.ex, 50), null); assert.ok(aim().weight <= at);
  s.steps = s.steps.map((x) => ({ ...x, load: 'body', ex: 'bodyweight-squat' }));
  assert.equal(aim(), null);
});
