/**
 * What the first whole-workout read found (Dec 24): moments that would stop, mislead or annoy a lifter, each as the
 * question they would ask. The gym is made up (buddy-gym.js), and "named" is the laptop, where the coach is called by name.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { Session } from '../../src/strength/session.js';
import { stillWords } from '../../src/strength/still-ui.js';
import { nextTime } from '../../src/strength/progression.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';

const BENCH = { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20, guess: true }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 15, guess: true }] };
/** Into the first set, by voice. */
async function started(o = {}) {
  const g = gym({ workout: BENCH, ...o });
  g.call = (t) => g.say(o.named ? `coach ${t}` : t);
  await g.wait(16);
  await g.call('ready');
  assert.equal(g.session.phase, 'set');
  return g;
}
const did = async (g, sec = 30) => { await g.wait(sec); await g.call('done'); await g.wait(1); };

test('Q: I walked off before the next lift. Does the coach start it without me?', async () => {
  const g = await started({ workout: { name: 'S', items: [{ ex: 'goblet-squat', sets: 1, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'row', sets: 1, low: 8, high: 12, reps: 10, weight: 15 }] } });
  await did(g);
  await g.wait(30 * 60);
  assert.equal(g.session.phase, 'rest', 'half an hour later it still waits');
  assert.equal(g.b.view().waiting, true, 'and says so');
  assert.equal(g.since(0).filter((s) => /^Say ready/.test(s)).length, 1, 'it asked once, not every minute');
  await g.say('ready');
  assert.equal(g.session.phase, 'set');
});

test('Q: "Done" slipped out seconds in, or I stopped short. Is a whole set saved without a word?', async () => {
  const g = await started();
  await did(g, 9);
  assert.equal(g.session.phase, 'rest', 'asked about, never refused');
  await g.wait(6);
  assert.match(g.all(), /Did you get them all\?/);
  await g.say('no');
  await g.wait(3);
  assert.equal(g.last(), 'How many did you get?');
  await g.say('four');
  await g.wait(2);
  assert.equal(g.session.log.at(-1).reps, 4);
  for (const answer of [null, 'yes']) {
    const h = await started();
    await did(h, 9);
    await h.wait(5);
    if (answer) await h.say(answer);
    await h.wait(3);
    assert.equal(h.session.log.at(-1).reps, 10, `${answer ?? 'silence'}: it stands`);
  }
});

test('Q: It asked "Over so soon? Tell me again." Do I have to say its name to tell it?', async () => {
  const words = async (ask) => {
    const g = await started({ named: true, workout: { name: 'S', items: [{ ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 15 }] } });
    g.buddy.counting = () => true; // the figure counts, as on the page
    await g.wait(11);
    if (ask) await g.say("coach, I'm done");
    if (ask) assert.equal(g.session.phase, 'set', 'it asks before it ends a set that has hardly begun');
    await g.wait(ask ? 11 : 1);
    await g.say('done');
    await g.wait(1);
    return g.session.phase;
  };
  assert.equal(await words(true), 'rest', 'it asked, so a plain "done" is the answer');
  assert.equal(await words(false), 'set', 'nobody asked: a bare word may be for someone else');
});

test('Q: I fixed the count on the screen instead. Is the next thing I say what I had left?', async () => {
  const g = await started();
  await did(g, 9);
  await g.wait(4);
  g.session.adjust({ reps: 7 });
  await g.say('two');
  await g.wait(1);
  const { reps, rir } = g.session.log.at(-1);
  assert.deepEqual([reps, rir], [7, 2]);
});

test('Q: I let "did you get them all" go by. Is my next number still what I had left?', async () => {
  const g = await started();
  await did(g, 9);
  await g.wait(26);
  await g.say('two');
  await g.wait(1);
  const { reps, rir } = g.session.log.at(-1);
  assert.deepEqual([reps, rir], [10, 2]);
});

test('Q: Does it doubt a set I did, a count I gave, or one I went back to?', async () => {
  const g = await started();
  await did(g, 20);
  const h = await started();
  await h.wait(9);
  await h.say('got six');
  const u = await started();
  await did(u, 30);
  await u.say('undo');
  await did(u, 2);
  for (const x of [g, h, u]) { await x.wait(8); assert.doesNotMatch(x.all(), /Did you get them all/); }
  assert.equal(h.session.log.at(-1).reps, 6);
});

test('Q: The weight changed. Does "Go" come while I am still turning the dials?', async () => {
  const g = await started();
  await did(g);
  await g.wait(14);
  await g.say('too heavy');
  await g.wait(2);
  assert.match(g.last(), /^Lighter for the next set\. Put both back in their cradles\. Dial both dumbbells to 17\.5 pounds\.$/, 'which set, and what the hands do');
  assert.equal(g.b.view().answer, '', 'said once: the screen already shows the weight and the dials');
  await g.wait(200);
  assert.equal(g.session.phase, 'rest');
  assert.deepEqual([g.b.view().gate, g.b.view().dial], [true, true]);
  await g.say('ready');
  assert.equal(g.session.phase, 'set');
  await did(g);
  await g.wait(100);
  assert.equal(g.session.phase, 'set', 'the same weight again starts on the clock');
});

test('Q: I am set up, but not rested. Does "ready" throw my rest away?', async () => {
  const g = await started();
  await did(g);
  await g.say('too heavy');
  await g.wait(8);
  await g.say('ready');
  await g.wait(1);
  assert.equal(g.session.phase, 'rest');
  assert.match(g.last(), /^\d+ seconds left\. Say ready again to go now\.$/);
  await g.wait(70);
  assert.doesNotMatch(g.b.view().answer, /seconds/, 'and a count of seconds does not stay up to be wrong');
  await g.wait(20);
  assert.equal(g.session.phase, 'set', 'and it starts by itself when the rest is over');
  await did(g);
  await g.say('too heavy');
  await g.wait(3);
  await g.say('ready');
  await g.wait(3);
  await g.say('ready');
  assert.equal(g.session.phase, 'set', 'said twice, it goes now');
});

test('Q: I did 7 at 20, then 10 and 10 at 17.5. What does next time ask for?', () => {
  const item = { ex: 'db-bench', low: 8, high: 12, weight: 20, sets: 3 };
  const n = nextTime(item, [{ reps: 7, weight: 20, rir: 1 }, { reps: 10, weight: 17.5, rir: 2 }, { reps: 10, weight: 17.5, rir: 2 }], DEFAULT_KIT);
  assert.deepEqual([n.action, n.weight, n.reps], ['hold', 17.5, 11]);
});

test('Q: On the laptop it asks me something. Do I have to say "coach" to answer?', async () => {
  const g = await started({ named: true, workout: { name: 'S', items: [{ ...BENCH.items[0], sets: 1 }] } });
  await did(g);
  await g.wait(10);
  assert.match(g.last(), /could you have done/);
  await g.say('two left');
  await g.wait(1);
  assert.equal(g.session.log.at(-1).rir, 2);
  // the same room, on a phone call
  for (const t of ['two hundred units shipped last week', 'yeah we can do two of those by Friday', 'three', 'yes']) {
    const h = await started({ named: true });
    await did(h);
    await h.wait(t === 'three' ? 30 : 14); // "three" long after the question is nobody's answer
    await h.say(t);
    await h.wait(1);
    assert.equal(h.session.log.at(-1).rir, null, t);
    assert.equal(h.calls.length, 0, t);
  }
});

test('Q: I am on a call and rushed a "done". Can a number from the call change my reps?', async () => {
  const quick = async () => { const g = await started({ named: true }); await did(g, 11); await g.wait(4); assert.match(g.all(), /Did you get them all/); return g; };
  const g = await quick();
  await g.say('two');
  await g.wait(1);
  assert.deepEqual([g.session.log.at(-1).reps, g.session.next.weight], [10, 20], 'a stray number changes nothing');
  const h = await quick();
  await h.say('no');
  await h.wait(3);
  assert.equal(h.last(), 'How many did you get?');
  await h.say('eight');
  await h.wait(1);
  assert.equal(h.session.log.at(-1).reps, 8, 'after "no", mine counts');
});

test('Q: I said "done" and forgot the name. Do I find out, and how soon does it speak up?', async () => {
  const g = await started({ named: true });
  await g.wait(40);
  const at = g.now();
  await g.say('done');
  await g.wait(1);
  assert.equal(g.session.phase, 'set');
  assert.equal(g.b.view().answer, 'Say “coach, done”.');
  assert.deepEqual(g.since(at), [], 'shown, not said over whoever it was for');
  await g.wait(1);
  await g.wait(40);
  await g.wait(3);
  assert.match(g.last(), /^Still going\?/, 'twice the time the reps need');
  await g.call('done');
  await g.wait(1);
  assert.equal(g.session.phase, 'rest');
  assert.equal(g.b.view().answer, '', 'and it is gone with the set');

  const h = gym({ workout: BENCH, named: true });
  await h.wait(16);
  await h.say('ready');
  await h.wait(1);
  assert.equal(h.session.phase, 'ready');
  assert.equal(h.b.view().answer, 'Say “coach, ready”.');
  for (const t of ['are you done with that report', 'we are not ready']) {
    const x = await started({ named: true });
    await x.wait(20);
    await x.say(t);
    await x.wait(1);
    assert.equal(x.b.view().answer, '', t);
  }
  const y = await started({ named: true });
  await did(y);
  await y.wait(20);
  await y.say('ready');
  await y.wait(1);
  assert.equal(y.b.view().answer, '', 'an ordinary rest waits for no word');
});

test('Q: Am I finished? The last set says so, and the summary does not keep me standing', async () => {
  const g = await started({ workout: { name: 'S', items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 8 }] } });
  await did(g);
  await g.wait(3);
  assert.match(g.last(), /^Last set done\.$/);
  await g.wait(10);
  assert.equal(g.session.phase, 'checkin', 'time to answer');
  await g.wait(17);
  assert.equal(g.session.phase, 'done');
});

test('Q: Is the weight said once, and how to hold it once?', async () => {
  const g = await started();
  for (let n = 0; n < 3; n++) { if (g.session.phase === 'rest') await g.wait(95); await did(g); }
  await g.wait(8);
  assert.match(g.all(), /Rest 90\. One-arm row next\. Dial one to 15\. Check the plates are locked\. 10 right arm, then 10 left arm, then Done\. Palm faces the bench\./);
});

test('Q: No microphone, and I tapped Done by mistake. Can the screen ask me too, and take my answer?', () => {
  const steps = [1, 2].map((set) => ({ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'each', set, of: 2, reps: 10, weight: 20, low: 8, high: 12, rir: [2, 3], restSec: 90 }));
  const quick = (at, o) => { const s = new Session(steps); s.start(0); s.done(at, o); return s; };
  assert.equal(quick(4000).view(4000).quick, true);
  assert.equal(quick(13333).view(13333).quick, true, 'a third of 40 seconds');
  assert.equal(quick(13334).view(13334).quick, false);
  assert.equal(quick(4000, { counted: true }).view(4000).quick, false);
  const yes = quick(4000);
  yes.sure();
  assert.deepEqual([yes.view(5000).quick, yes.log[0].reps], [false, 10]);
  const no = quick(4000);
  no.fix(0, { rir: 2 });
  assert.equal(no.view(5000).quick, true, 'how hard it was is another question');
  no.fix(0, { reps: 4 });
  assert.deepEqual([no.view(5000).quick, no.log[0].reps], [false, 4]);
  const back = quick(4000);
  back.undo(5000);
  back.callBack(5250);
  back.done(7000);
  assert.equal(back.view(7000).quick, false, 'gone back to, its time is not known');
  const next = quick(4000);
  next.skipRest();
  assert.equal(next.view(9000).quick, false, 'gone with the next set');
});

/* ---------- a set nobody finished (Dec 24): it must not run for an hour, nor count as one ---------- */

test('Q: I was called away in the middle of a set. What does it say when I look over an hour later?', async () => {
  const g = await started({ named: true });
  await did(g);
  await g.wait(100); // the rest, and into set 2
  assert.equal(g.session.phase, 'set');
  const at = g.session.view(g.now()).elapsedSec;
  await g.wait(3600);
  const v = g.session.view(g.now());
  assert.equal(v.still, true);
  assert.ok(v.elapsedSec - at < 60, `the clock stopped: ${v.elapsedSec - at} s more`);
  assert.equal(v.setsDone, 1, 'what was done is kept');
  assert.equal(g.since(0).filter((s) => /^Paused/.test(s)).length, 1, 'said once, to the room');
  assert.deepEqual(stillWords(v), { title: 'Paused', sub: 'Nothing moved, so the clock stopped.', go: ['Carry on', 'This set again'], done: ['I did this set', `All ${v.step.reps} reps`], end: ['End workout', 'Your set is kept'] });
  await g.call('carry on');
  assert.deepEqual([g.session.phase, g.session.view(g.now()).still, g.session.view(g.now()).setsDone], ['set', false, 1]);
  await did(g);
  const row = g.session.log.at(-1);
  assert.ok(row.away > 3000, 'the set says how long nobody was there');
  assert.ok(g.session.view(g.now()).elapsedSec - at < 120);
});

test('Q: Someone else is talking in the room while I am gone. Does that start it again?', async () => {
  const g = await started({ named: true });
  await g.wait(1200);
  await g.say('did you see where the keys went');
  assert.equal(g.session.view(g.now()).still, true);
  await g.call('done');
  assert.equal(g.session.log.length, 1, '"done" still means the set was done');
});

test('Q: I came back and just want to stop. Is the hour in my workout time?', async () => {
  const g = await started();
  await did(g);
  await g.wait(3600);
  await g.say('finish');
  assert.equal(g.session.phase, 'done');
  assert.ok(g.session.view(g.now()).elapsedSec < 240, `${g.session.view(g.now()).elapsedSec} s`);
});

test('Q: I was gone during a rest for a new lift. Does the time to set it up say an hour?', () => {
  const s = new Session([{ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'each', set: 1, of: 1, reps: 10, weight: 20, restSec: 90 }, { kind: 'work', ex: 'row', name: 'Row', load: 'one', side: true, set: 1, of: 1, reps: 10, weight: 20, restSec: 0 }]);
  s.start(0);
  s.tick(1);
  s.done(40e3);
  s.hold(120e3, 10); // a new lift waits for "ready"
  for (let t = 121e3; t <= 4000e3; t += 1000) { s.hold(t, 10); s.tick(t); }
  assert.equal(s.view(4000e3).still, true);
  s.skipRest(4000e3, true);
  s.done(4060e3);
  const { wait, go } = s.log[1];
  assert.ok(go - wait <= 100e3, `${(go - wait) / 1000} s to change lifts`);
});

test('Q: The page closed while it stood still. Is it still paused time?', () => {
  const s = new Session([{ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'each', set: 1, of: 1, reps: 10, weight: 20, restSec: 0 }]);
  s.start(0);
  s.tick(1);
  s.tick(1000e3);
  assert.equal(s.view(1000e3).still, true);
  const back = Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: 9000e3, savedAt: 5000e3 });
  assert.ok(back.view(9000e3).elapsedSec <= 41, `${back.view(9000e3).elapsedSec} s`);
});
