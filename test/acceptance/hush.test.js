/**
 * Hush (src/hush.js, ADR 0056). The owner, Dec 22, was looking at a ride view to give feedback and the coach kept
 * reading out numbers over it. The rider's questions: "how do
 * I shut it up right now, will it stay shut, what did it say meanwhile, and how do I get it back?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gearRow } from '../../src/gear.js';
import { readFileSync } from 'node:fs';
import { Hush, wantsBack } from '../../src/hush.js';
import { Director } from '../../src/director.js';
import { understand } from '../../src/talk.js';
import { wired, facts } from '../fixtures/wired.mjs';

const HOT = 'Heart rate 178, near your max of 190. Ease off.';
const src = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

test('one word stops it mid-line, and nothing after it is said, chimed or written out; the coach keeps its turns', async () => {
  const w = wired(); await w.wait(1000);
  w.director.say('Interval 2 of 4: 180 to 200 watts for 3 minutes. Settle in.', 'step'); await w.wait(500);
  await w.talks('quiet'); await w.wait(1500);
  assert.equal(w.hush.on, true); assert.ok(w.spoken[0].cut, 'the line ran on');
  const n = w.spoken.length; w.tones.length = 0;
  assert.equal(w.director.say('In 10 seconds, rest.', 'step'), true); w.director.tone('go'); w.director.say('Back in your band.', 'nudge');
  await w.wait(20000);
  assert.equal(w.spoken.length, n); assert.deepEqual(w.tones, []); assert.ok(!w.shown.includes('In 10 seconds, rest.'), 'a transcript takes room the numbers need');
  assert.equal(w.director.say('In 10 seconds, rest.', 'step'), false, 'hushed or not, the same line twice in 30 s is dropped');
});

test('the mic keeps listening: "talk to me" brings it back; a class talking, or its own name for a zone, does not', async () => {
  const w = wired(); await w.wait(1000); await w.talks('quiet'); await w.wait(1500);
  for (const line of ['alright everybody talk to your neighbour', 'come back down to the saddle', 'speak up team']) { await w.talks(line); await w.wait(2000); assert.equal(w.hush.on, true, line); }
  assert.equal(w.asked.length, 0, 'a class ran up calls while hushed');
  await w.talks('coach talk to me'); await w.wait(3000);
  assert.equal(w.hush.on, false); assert.equal(w.said().at(-1), "I'm back.");
  assert.deepEqual(w.lines('hush'), [{ act: 'hushed', by: 'voice' }, { act: 'back', by: 'voice' }], 'the report says how');
  for (const q of ['quiet', 'stop talking', 'coach, stop talking please', 'stop talking to me', 'shut up', 'be quiet', 'turn your voice off', "don't talk", 'mute']) assert.equal(understand(q), 'quiet', q);
  for (const q of ['stop', 'no talking about work today', 'keep it quiet through the hips']) assert.notEqual(understand(q), 'quiet', q);
  for (const q of ['talk', 'talk to me', 'start talking again', 'you can talk', 'unmute', 'coach, come back']) assert.ok(wantsBack(q), q);
  for (const q of ['talking about hills', 'talk me through it', 'come back down', 'sound good', 'quiet']) assert.ok(!wantsBack(q), q);
});

test('hushed, a question to the coach by name is answered in writing, and it never speaks first', async () => {
  const w = wired({ reply: () => 'Hold it there.' }); await w.wait(1000); await w.talks('quiet'); await w.wait(1500); const n = w.spoken.length;
  await w.talks("what's my heart rate"); await w.wait(3000); assert.match(w.shown.at(-1), /^Heart rate 124/);
  await w.talks('coach should I ease off a bit'); await w.wait(4000); assert.equal(w.asked.length, 1); assert.equal(w.shown.at(-1), 'Hold it there.');
  for (let i = 0; i < 300; i++) { w.talk.tick(); await w.wait(2000); }
  assert.equal(w.asked.length, 1); assert.equal(w.spoken.length, n);
});

test('feedback still gets written down while it is hushed, and waits for a look instead of going public unheard', async () => {
  const { Outbox } = await import('../../src/send-note.js'); const sent = [];
  const w = wired({ outbox: ({ now, storage }) => new Outbox({ storage, now, build: () => 'x', fetchImpl: async (...a) => { sent.push(a); return { ok: true, json: async () => ({}) }; } }) });
  await w.wait(1000); await w.talks('quiet'); await w.wait(1500); const n = w.spoken.length;
  await w.talks('feedback the numbers on this view are too small'); await w.wait(60000);
  assert.match(w.lines('feedback')[0].text, /too small/); assert.equal(w.spoken.length, n); assert.equal(sent.length, 0);
  assert.deepEqual(w.box.notes.map((x) => x.state), ['review']); assert.match(w.shown.at(-1), /look at after the ride/);
});

test('a hush that comes after the feedback, while it is summed up or read back, keeps it from going public unheard', async () => {
  const { Outbox, AUTO_KEY, saveInvite } = await import('../../src/send-note.js');
  for (const wait of [7000, 9500]) { // still being summed up; being read back
    const sent = [];
    const w = wired({ ms: 3000, reply: () => 'SHORT: The numbers are too small ASK: none', outbox: ({ now, storage }) => { saveInvite(storage, { relay: 'AKfycbMADEUPMADEUPMADEUP', code: 'abc123def456' }); storage.setItem(AUTO_KEY, 'on'); return new Outbox({ storage, now, build: () => 'abc1234 2026', fetchImpl: async (...a) => { sent.push(a); return { ok: true, json: async () => ({ ok: true, n: 1 }) }; } }); } });
    await w.wait(1000); await w.talks('feedback the numbers on this view are too small'); await w.wait(wait);
    assert.ok(w.talk.filing.open && !w.talk.filing.open.heard, `${wait}: the test missed its moment`);
    w.setHush(true, 'tap'); await w.wait(90000);
    assert.equal(sent.length, 0, `${wait}: it went out unheard`); assert.deepEqual(w.box.notes.map((x) => x.state), ['review']);
  }
});

test('two things still get through: help when he feels faint, and one "ease off" each time heart rate nears max', async () => {
  const w = wired(); await w.wait(1000); await w.talks('quiet'); await w.wait(1500);
  await w.talks('I feel dizzy'); await w.wait(3000); assert.match(w.said().at(-1), /^Stop pedaling/);
  const h = new Hush(); h.begin({ quiet: true });
  assert.equal(h.holds(HOT, { hot: true }), false); assert.equal(h.holds(HOT, { hot: true }), true, 'once a spell, not every minute'); h.calm(); assert.equal(h.holds(HOT, { hot: true }), false);
  h.begin({ quiet: true, practice: true }); assert.equal(h.holds(HOT, { hot: true }), true, 'a made-up heart rate is nobody in danger'); assert.equal(h.holds('Stop pedaling', { urgent: true }), false);
  h.begin({ quiet: true }); assert.equal(h.holds('Heart rate 178, near your max of 190. That\'s normal in a hard interval; keep to the power.'), true, 'good news can wait');
  assert.equal(h.holds('In your band. 178 watts.', { hot: true }), true); assert.equal(h.holds(null), true); h.begin({}); assert.equal(h.holds('Anything'), false, 'a new ride starts talking');
});

test('every near-max line the coach has is one hush lets through', () => {
  for (const f of ['src/heart-guard.js', 'src/coach.js', 'src/talk.js']) assert.match(src(f), /'over' : 'near'\} your max/, `${f} words it another way: src/hush.js must know it`);
});

test('not hushed, nothing changes: lines are said', () => {
  let t = 0; const said = [];  const d = new Director({ speak: (x) => said.push(x), chime: () => {}, now: () => t });
  d.say('One.', 'step'); t = 9000; d.answer('Two.'); assert.deepEqual(said, ['One.', 'Two.']);
  d.muted = () => true; t = 40000; d.say('Three.', 'step'); d.drop(); assert.equal(d.held, null); t += 1; d.release(); assert.equal(said.length, 2);
});

test('Hush is a tap away on every ride: at the end of the strip, on the megaphone with no key, and the whole strip brings the voice back', () => {
  const html = src('index.html'); const css = src('talk.css');
  assert.match(html, /<button id="talk-hush"[^>]*>Hush<\/button>/); assert.match(html, /<button id="talk-back"[^>]*><b>Hushed<\/b>/);
  assert.match(css, /\[data-key='false'\]:not\(\[data-strip='hushed'\]\) \{ display: none; \}/, 'no key, no strip, but never silent with nothing to tap (ADR 0057)');
  assert.match(gearRow({ voice: 'on' }), /<button type="button" class="gear" data-gear="voice"/); assert.match(src('gear.css'), /data-gear="voice"\]::after \{[^}]*inset: -19px -15px/, 'a full thumb, as small as the icon looks');
  assert.match(css, /\[data-strip='hushed'\] > :not\(\.talk-back\)/);
  assert.match(html, /id="talk-back-mic" role="img"/); assert.match(css, /\.talk-back i\[data-mic='on'\]/, 'hushed, the mic is still hot, and the strip has to say so');
  assert.match(css, /prefers-reduced-motion: no-preference\) \{\s*\.ping|prefers-reduced-motion: no-preference\)[^@]*\.ping/, 'the pulse is for phones that allow motion');
});

test('practice rides start hushed; Show me a ride, which promises the voice, and real rides start talking', () => {
  assert.match(src('src/app.js'), /ready\(\{ quiet: demo && !played, practice: demo \}\)/);
  assert.ok(src('src/app.js').indexOf('talk?.ready(') < src('src/app.js').indexOf('workout.start(coach, Date.now(), demo'), 'the opening line comes before the hush');
  assert.equal(understand('quiet'), 'quiet'); assert.ok(facts());
});
