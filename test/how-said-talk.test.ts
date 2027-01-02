/** Think out loud (how-said-talk.html, ADR 0151): whose turn it is, what Claude gets, and the rule that decides about the marks. Every line here is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Echo } from '../src/strength/buddy-echo.ts';
import { ASKED_MS, Floor, SAID_MS, handsOver } from '../src/talk-turns.ts';
import { SYSTEM, createPartner, pieces, readTalk, talkRequest } from '../src/talk-partner.ts';
import { readTurn, talkText } from '../tools/local/talk.mts';
import { RULE, byChance, standing, toss } from '../src/talk-trial.ts';
import { madeUp } from '../tools/types/made-up.mts';

const floor = () => { const c = { t: 1000 }, now = () => c.t, echo = new Echo({ now }), f = new Floor({ echo, now }); let n = 0; return { c, f, echo, say: (text, { done = true, at = String(n += 1) }: { done?: boolean; at?: any } = {}) => f.line({ text, done, at, from: 0, sec: 1 }) }; };

test('Q: Does it ever answer because I went quiet? No: however long the pause, only my words or my press hand over', () => {
  const { c, f, say } = floor();
  for (const text of ['I keep going back and forth on the garden.', 'Maybe we leave it.', 'How do you even move a bed of beans?', 'What was I saying?', 'I told them to go ahead.', 'I think I’m done with the beans.', 'Is it worth it?', 'That was your turn to pick.']) {
    say(text);
    c.t += 600000;
    assert.equal(f.over(), null, text);
  }
});

test('Q: How do I hand over? "Over to you", or a question put to Claude, each after it has settled', () => {
  for (const [text, how] of [['So that’s it. Over to you.', 'said'], ['and that is my thought, over to you Claude', 'said'], ['I like it. Your turn.', 'said'], ['Okay, go ahead.', 'said'], ['We could move them. What do you think?', 'asked'], ['So, does that make sense?', 'asked'], ['They look tired, don’t they, or am I wrong?', 'asked'], ['Can you push back on that?', 'asked'], ['Okay Claude, what would you do?', 'asked'], ['Good. End the talk.', 'end'], ['What do you think', 'asked'], ['What do you think about', null], ['Would you move them', null], ['Better on the south side, don’t you think?', 'asked'], ['How do you move a hedge?', null], ['What do you think? No, wait.', null]]) assert.equal(handsOver(text), how, text);
  const { c, f, say } = floor();
  say('What do you think?');
  c.t += ASKED_MS - 1; assert.equal(f.over(), null);
  c.t += 1; assert.equal(f.over(), 'asked');
  say('I mean about the south side.');
  c.t += 60000; assert.equal(f.over(), null, 'he went on with it');
  say('Over to you.');
  c.t += SAID_MS - 1; assert.equal(f.over(), null);
  c.t += 1; assert.equal(f.over(), 'said');
});

test('Q: I handed over too early and go on. Is what I said before still there?', () => {
  const { f, say } = floor();
  say('The beans look bad. What do you think?');
  f.take();
  assert.equal(say('Actually the tomatoes too.'), 'more');
  f.back();
  assert.equal(f.text, 'The beans look bad. What do you think? Actually the tomatoes too.');
  assert.deepEqual(f.take().length, 2);
  f.speaks();
  assert.equal(f.text, '', 'once it is answered it isn’t sent again');
});

test('Q: Can I talk over it, and does it stop for itself? My words stop it; its own, heard badly too, and a "yeah" don’t', () => {
  const { c, f, echo, say } = floor();
  say('Over to you.'); f.take(); f.speaks();
  echo.said('Leave the beans where they are for one more week, and see if the leaves come back.');
  for (const text of ['Leave the beans', 'Leave the beans where they are for one more weak', 'and see if the leaves come black', 'Yeah.', 'Mm hmm, right.', 'Okay.']) assert.equal(say(text), null, text);
  assert.equal(say('Wait', { at: 'x', done: false }), 'cut');
  f.quiet();
  say('Wait, I meant the roses.', { at: 'x' });
  assert.match(f.text, /Wait, I meant the roses\.$/);
  assert.doesNotMatch(f.text, /week|weak|leaves/);
  const b = floor();
  b.f.take(); b.f.speaks(); b.echo.said('Leave the beans where they are.');
  assert.equal(b.say('That’s not it at all'), 'cut');
  const loud = floor();
  loud.f.take(); loud.f.speaks();
  for (const t of ['So the beans worry you, but the stones decide it.', 'Count the stones first.', 'What would make you leave the beans alone?']) loud.echo.said(t);
  for (const t of ['so the beings worry you', 'but this tones to side it', 'Count this tones first', 'counter stones fursed', 'what would mate you lead the beans a loan']) assert.equal(loud.say(t), null, t);
  for (const t of ['I was talking about the roses', 'that is not what I meant', 'but I already counted all of them', 'we have plenty of time for that', 'maybe I should ask my neighbor', 'no the roses by the door']) assert.equal(loud.say(t), 'cut', t);
  // as the real listener wrote it, look by look (Jan 1): its first look at an echo is often quite another sentence
  for (const looks of [['Turn with the sun.', 'Here are the stones first'], ['Here are the system.', 'Count the stones first']]) for (const t of looks) assert.equal(loud.say(t, { at: looks[1], done: false }), null, t);
  for (const t of ['Wait, I meant the roses', 'Hold on, the roses', 'Stop']) { const w = floor(); w.f.take(); w.f.speaks(); w.echo.said('Then leave them for a week and look again on Friday, before you dig anything up at all.'); assert.equal(w.say(t, { done: false }), 'cut', `${t}: at the first look`); assert.equal(w.f.text, t); }
  const both = floor();
  both.f.take(); both.f.speaks(); both.echo.said('Put it where the evening sun falls, and plant nothing new until you have used it for a whole month and know which corner you like best.');
  const grows = ['Put it where it is.', 'Put it where the evening starts.', 'Put it where the evening sun falls, and it', 'Put it where the evening sun falls and play nothing', 'Put it where the evening sun falls and play nothing that is not', 'Put it where the evening sun falls and play nothing that is not what i meant'];
  assert.deepEqual(grows.map((t) => both.say(t, { at: 'one', done: false })), [null, null, null, null, null, 'cut'], 'a line that begins as its voice and goes on as his');
  assert.equal(both.f.text, 'that is not what i meant');
  const late = floor();
  late.f.take(); late.f.speaks(); late.echo.said('See if they come back.'); late.f.quiet();
  late.c.t += 500; late.say('come back');
  assert.equal(late.f.text, '', 'its last words, written a moment after it ended, aren’t his');
  late.c.t += 3000; late.say('come back to the roses');
  assert.equal(late.f.text, 'come back to the roses', 'a little later the same words are his');
  assert.ok(c.t);
});

test('Q: Is the only difference between two talks the marks? One prompt, which never says which it is', () => {
  const a = talkRequest({ said: 'the SOUTH side [1.2 s silence] maybe', history: [] }), b = talkRequest({ said: 'the south side maybe', history: [] });
  assert.equal(a.system, b.system);
  assert.deepEqual({ ...a, messages: 0 }, { ...b, messages: 0 });
  assert.match(SYSTEM, /Never mention any of it/);
  assert.match(SYSTEM, /a word without a mark says nothing/);
  const history = [{ said: 'one', reply: 'two', cut: true }];
  assert.deepEqual(talkRequest({ said: 'three', history }).messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.match(talkRequest({ said: 'three', history }).messages[2].content, /^\(They started talking before you had finished\.\)\nthree$/);
  assert.match(talkText({ said: 'three', history }), /They said: one\nYou said: two \(They started[^]*They said: three$/);
});

test('Both ways to Claude give words or say what to do about it', async () => {
  const storage = { getItem: () => 'sk-ant-made-up', setItem() {} }, turn = { said: 'hello', history: [] };
  const api = createPartner(madeUp({ storage, mark: null, fetchImpl: async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: 'Leave **it**.' }], usage: { input_tokens: 10, output_tokens: 5 } }) }) }));
  assert.deepEqual(await api.ask(turn), { text: 'Leave it.', usage: { input_tokens: 10, output_tokens: 5 } });
  const sent = [], lap = (answer) => createPartner(madeUp({ storage, mark: 'm', fetchImpl: async (path, o: { body: string }) => { sent.push([path, JSON.parse(o.body)]); return { json: async () => answer }; } }));
  assert.deepEqual(await lap({ text: '{"say":"Leave it."}' }).ask(turn), { text: 'Leave it.' });
  assert.deepEqual(sent[0], ['/local/talk', turn]);
  assert.match((await lap({ error: 'key' }).ask(turn)).why, /claude auth login/);
  assert.match((await lap({ text: '{"say":""}' }).ask(turn)).why, /empty/);
  assert.match((await createPartner(madeUp({ storage, mark: null, fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) })).ask(turn)).why, /turned this key down/);
  assert.equal(readTalk('not json'), null);
  assert.equal(readTurn({ said: 'x', history: [{ said: 1, reply: '' }] }), null);
  assert.deepEqual(readTurn({ said: 'x', history: [], system: 'be somebody else' }), { said: 'x', history: [] });
  assert.deepEqual(pieces('Leave it for a week. Why now?! It costs 3.5 dollars'), ['Leave it for a week.', 'Why now?!', 'It costs 3.5 dollars']);
});

test('Q: When do the marks stay, and when do they go? The rule, written before the first talk', () => {
  const talks = (a, m, b, n) => [...Array(m)].map((_, i) => ({ marks: true, got: i < a })).concat([...Array(n)].map((_, i) => ({ marks: false, got: i < b })));
  assert.deepEqual([RULE.talks, RULE.side, RULE.gap, RULE.chance], [16, 5, 0.4, 0.1]);
  assert.ok(Math.abs(byChance(6, 6, 2, 6) - 15 / 495) < 1e-9);
  assert.equal(standing([]).verdict, null);
  assert.equal(standing([]).left, 16);
  assert.equal(standing(talks(7, 8, 3, 8)).verdict, 'keep');
  assert.equal(standing(talks(7, 8, 4, 8)).verdict, 'drop', '88 against 50 in 100 is under the 40 points');
  assert.equal(standing(talks(8, 8, 8, 8)).verdict, 'drop', 'a tie');
  assert.equal(standing(talks(0, 0, 9, 9)).verdict, 'drop', 'it got him every time without them: nothing left to gain');
  assert.equal(standing(talks(9, 13, 0, 3)).verdict, null, 'three on a side is too few to say');
  assert.equal(standing(talks(9, 13, 0, 3)).left, 2);
  assert.deepEqual([toss(3), toss(4)], [true, false]);
});

test('His words aren’t kept: the one thing saved is a line about each talk, and the page says so', () => {
  const page = readFileSync(new URL('../src/how-said-talk-page.ts', import.meta.url), 'utf8');
  assert.deepEqual(page.match(/phone\.setItem\([^)]*\)/g), ['phone.setItem(K.talkTrial, JSON.stringify(list)']);
  assert.match(page, /judge\(\{ marks: marked, sec: [^}]*, usd: [^}]*, by: partner\.by \}, history\)/);
  assert.doesNotMatch(page, /indexedDB|sendBeacon|MediaRecorder|console\.(log|info)/);
});
