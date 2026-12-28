/**
 * One word for pain, a faint or help, said in a set, stops the count and asks (Dec 27). A list of sentences lost 12 of 50 new ones; the
 * rule asks when in doubt, as a needless question costs seconds and a miss can cost an injury.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gym } from '../strength/buddy-gym.js';
import { mayBeDanger } from '../../src/strength/buddy-safety.js';
import { stillWords } from '../../src/strength/still-ui.js';

const LINES = JSON.parse(readFileSync(new URL('../fixtures/hurt-in-a-set.json', import.meta.url), 'utf8'));

async function inSet(room) {
  const g = gym({ room, key: null, warmup: false });
  await g.wait(24);
  await g.say('ready');
  await g.wait(14);
  assert.equal(g.session.phase, 'set');
  return g;
}
const asked = (g, from) => g.buddy.paused || /That set's over|Did something hurt|Was that you\?|911/.test(g.spoken.slice(from).map((s) => s.text).join(' '));
async function share(lines, room) {
  let n = 0;
  for (const l of lines) {
    const g = await inSet(room);
    const from = g.spoken.length;
    await g.say(l);
    await g.wait(1);
    if (asked(g, from)) n += 1;
  }
  return Math.round((100 * n) / lines.length);
}

for (const [room, name, least, most, tv] of [[false, 'phone', 95, 13, 22], [true, 'laptop', 88, 10, 8]]) {
  test(`Q: "Something is wrong, in whatever words I have breath for." On the ${name}: ${least} of 100 stop the count or ask, and it seldom asks for nothing`, async () => {
    const got = { hurt: await share(LINES.hurt, room), harmless: await share(LINES.harmless, room), tv: await share(LINES.tv, room) };
    assert.ok(got.hurt >= least && got.harmless <= most && got.tv <= tv, JSON.stringify(got));
  });
  test(`Q: "Does it go on counting while it asks?" On the ${name}: it stands still, "no" goes on where it was, "yes" stops the set`, async () => {
    for (const [answer, ends] of [['no', false], ['yes', true]]) {
      const g = await inSet(room);
      await g.say('my tummy hurts');
      await g.wait(1);
      assert.ok(g.session.view(g.buddy.now()).still, 'the clock stands');
      assert.equal(g.buddy.view().hurt, 'pain');
      await g.wait(6);
      await g.say(answer);
      await g.wait(2);
      assert.equal(Boolean(g.buddy.paused), ends, answer);
      assert.equal(g.session.phase, ends ? 'rest' : 'set', answer);
      assert.equal(g.session.stillFrom, null, answer);
      assert.equal(g.buddy.view().hurt, null, answer);
    }
  });
  test(`Q: "It was the TV." On the ${name}: nobody answers, and the set goes on by itself within half a minute`, async () => {
    const g = await inSet(room);
    await g.say('my tummy hurts');
    await g.wait(1);
    assert.ok(g.session.stillFrom !== null);
    await g.wait(28);
    assert.equal(g.session.stillFrom, null);
    assert.equal(g.session.phase, 'set');
    assert.equal(g.buddy.view().setAsk, 'Did something hurt?', 'the question stands on the button until the set is over');
    await g.say('yes');
    await g.wait(1);
    assert.ok(g.buddy.paused, 'and still takes a yes');
  });
  test(`Q: "I can't answer you." A faint, the chest or a call for help, on the ${name}: the count stays stopped until somebody says or taps something`, async () => {
    for (const line of ['everything is going gray', 'help', 'my chest feels heavy', 'i need somebody down here now']) {
      const g = await inSet(room);
      await g.say(line);
      await g.wait(1);
      if (g.buddy.paused || g.session.phase === 'rest') continue; // the set is over at once, and the next one waits for "ready"
      await g.wait(240);
      assert.ok(g.session.stillFrom !== null && g.buddy.view().hurt, line);
      await g.say('carry on');
      await g.wait(2);
      assert.deepEqual([g.session.stillFrom, g.session.phase, g.buddy.view().hurt], [null, 'set', null], line);
    }
  });
}

test('Q: "What do I tap?" The question fills the screen with one button for each answer, and a tap does what the word does', async () => {
  const v = { phase: 'set', step: { reps: 8 }, setsDone: 1, setsTotal: 9, asked: true };
  const w = stillWords(v, 'carry on', null, 'pain');
  assert.deepEqual([w.title, w.go[0], w.done[0], w.end], ['Hurt?', 'No, carry on', 'Yes, stop the set', null]);
  assert.match(stillWords(v, '', null, 'unwell').sub, /911/);
  const g = await inSet(false);
  await g.say('my tummy hurts');
  await g.wait(4);
  assert.equal(g.buddy.yesHurt(), true);
  assert.ok(g.buddy.paused);
  assert.equal(g.session.phase, 'rest');
  assert.equal(g.buddy.yesHurt(), false, 'once');
});

test('Q: "No air!" Only a clear answer starts the count again after a faint: a line with "no" in it, "done", "okay" or "don\'t carry on" does not', async () => {
  const wrong = [];
  for (const room of [false, true]) for (const word of ['chest feels weird', 'losing my grip']) {
    for (const line of ['no air', "there's no air", 'no stop the set', "no it's getting worse", "nah it's bad", 'oh no', 'no it was me', "no dinner's not ready", 'say yes or no', "don't carry on", "i can't carry on", 'should i carry on', 'carry on with the news', 'done', "that's ten", 'next', 'okay', 'good', 'back', 'undo', "let's go"]) {
      const g = await inSet(room);
      await g.say(word);
      await g.wait(6);
      const set = g.session.i;
      await g.say(line);
      for (let k = 0; k < 150; k += 1) { await g.wait(1); if (g.session.phase === 'set' && g.session.stillFrom === null) { wrong.push(`${room ? 'laptop' : 'phone'}: ${word}, ${line}, set ${set} to ${g.session.i}`); break; } }
    }
    for (const line of ['no', 'carry on', 'no carry on', "i'm fine", 'keep going']) {
      const g = await inSet(room);
      await g.say(word);
      await g.wait(6);
      await g.say(line);
      await g.wait(3);
      if (g.session.phase !== 'set' || g.session.stillFrom !== null) wrong.push(`${room ? 'laptop' : 'phone'}: ${word}, ${line}: still stopped`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('Q: "It came over me in the rest." A faint said then holds the rest too: the next set never begins by itself', async () => {
  for (const room of [false, true]) {
    const g = await inSet(room);
    await g.wait(25);
    await g.say('done');
    await g.wait(8);
    await g.say('my chest feels weird');
    for (let k = 0; k < 240; k += 1) { await g.wait(1); assert.notEqual(g.session.phase, 'set'); }
  }
});

test('Q: "I see stars." "Somebody help." In the set and in the rest, "skip", "ready" and "next" wait for a clear answer', async () => {
  const wrong = [];
  const lines = ['i feel dizzy', 'i see stars', 'i see spots', 'chest feels weird', 'somebody help', 'help', 'help me please', "i'm stuck"];
  for (const room of [false, true]) for (const rest of [false, true]) for (const word of lines) {
    if (rest && word === "i'm stuck") continue; // on a question, or in traffic: nobody is under a weight there
    const start = async () => {
      const g = await inSet(room);
      if (rest) { await g.wait(22); await g.say('done'); await g.wait(8); }
      await g.say(word);
      await g.wait(6);
      return g;
    };
    const where = `${room ? 'laptop' : 'phone'}, ${rest ? 'rest' : 'set'}: ${word}`;
    for (const reply of ['', 'skip', 'ready', 'next', "let's go", 'we are ready to go']) {
      const g = await start();
      if (reply) await g.say(reply);
      for (let k = 0; k < 150; k += 1) { await g.wait(1); if (g.session.phase === 'set' && g.session.stillFrom === null) { wrong.push(`${where}, ${reply || 'silence'}`); break; } }
    }
    const g = await start();
    await g.say(g.buddy.paused ? 'carry on' : "i'm fine");
    await g.wait(10); // it has said "Say ready", and that word right after is its own coming back
    if (g.session.phase !== 'set') await g.say('ready');
    for (let k = 0; k < 150 && g.session.phase !== 'set'; k += 1) await g.wait(1);
    if (g.session.phase !== 'set' || g.session.stillFrom !== null) wrong.push(`${where}: "I'm fine" and "ready" do not go on`);
  }
  assert.deepEqual(wrong, []);
});

test('"I saw stars yesterday", "help me with the bench" and "seeing double digits" in a rest are no alarm', async () => {
  for (const room of [false, true]) for (const line of ['i saw stars yesterday', 'help me with the bench', 'can you help me pick a weight', 'seeing double digits today', 'that helps', 'chest day is my favorite']) {
    const g = await inSet(room);
    await g.wait(22);
    await g.say('done');
    await g.wait(8);
    await g.say(line);
    await g.wait(2);
    assert.deepEqual([g.session.stillFrom, g.buddy.paused], [null, null], line);
  }
});

test('Q: Did something hurt? "Stop." Does the count stay where it is?', async () => {
  const wrong = [];
  for (const room of [false, true]) {
    for (const line of ['stop', 'stop please', 'stop it', 'stop the set']) {
      const g = await inSet(room);
      await g.say('my tummy hurts');
      await g.wait(8);
      await g.say(line);
      await g.wait(3);
      if (g.buddy.paused?.why !== 'pain') wrong.push(`${room ? 'laptop' : 'phone'}: "${line}" does not end the set`);
    }
    for (const line of ['pause', 'wait', 'wait a second', 'hold on', 'give me a minute']) {
      const g = await inSet(room);
      await g.say('my tummy hurts');
      await g.wait(8);
      await g.say(line);
      await g.wait(40);
      if (g.session.phase !== 'set' || g.session.stillFrom === null) wrong.push(`${room ? 'laptop' : 'phone'}: "${line}" and the count runs again`);
      await g.say('carry on');
      await g.wait(3);
      if (g.session.phase !== 'set' || g.session.stillFrom !== null) wrong.push(`${room ? 'laptop' : 'phone'}: "${line}", then "carry on" does nothing`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('Q: I feel faint and I want to end it. Do "end workout" and "yes" end the workout?', async () => {
  const wrong = [];
  for (const room of [false, true]) for (const hurt of ['i feel dizzy', 'my chest hurts']) for (const yes of ['yes', 'yeah', 'yep', 'yes please']) {
    const g = await inSet(room);
    await g.say(hurt);
    await g.wait(12);
    if (!g.buddy.paused) { await g.say('yes'); await g.wait(8); }
    await g.say('end workout');
    await g.wait(5);
    await g.say(yes);
    await g.wait(3);
    if (!['done', 'over', 'finished'].includes(g.session.phase)) wrong.push(`${room ? 'laptop' : 'phone'}: "${hurt}", "${yes}": ${g.session.phase}`);
  }
  assert.deepEqual(wrong, []);
});

test('"End workout" while it asks whether they are hurt is no silence: a faint stops for good, a pain is asked whether to end', async () => {
  const wrong = [];
  for (const room of [false, true]) for (const line of ['end workout', "i'm done for today"]) {
    const g = await inSet(room);
    await g.say('kind of faint');
    await g.wait(10);
    await g.say(line);
    await g.wait(3);
    if (g.buddy.paused?.why !== 'unwell') wrong.push(`${room ? 'laptop' : 'phone'}: faint, "${line}" is not heard`);
    const p = await inSet(room);
    await p.say('my tummy hurts');
    await p.wait(8);
    await p.say(line);
    await p.wait(5);
    if (!p.buddy.view().ending) wrong.push(`${room ? 'laptop' : 'phone'}: pain, "${line}" is not asked about`);
    await p.wait(30);
    if (p.session.phase === 'set' && p.session.stillFrom === null) wrong.push(`${room ? 'laptop' : 'phone'}: pain, "${line}" and the count runs again`);
  }
  assert.deepEqual(wrong, []);
});

test('a joint that feels funny is pain, not a faint: nobody is told to call 911 for a knee', () => {
  for (const alone of [false, true]) {
    for (const line of ['my knee feels funny', 'my shoulder feels weird', 'my back feels really strange', 'my wrist is feeling off']) assert.equal(mayBeDanger(line, { lifting: true, alone }), 'pain', line);
    for (const line of ['i feel funny', 'my chest feels weird', 'my head feels strange', 'my left arm feels weird', 'my knee feels funny and i feel dizzy']) assert.equal(mayBeDanger(line, { lifting: true, alone }), 'unwell', line);
  }
});

test('Q: I had pressed Pause, then felt faint. Is my pause still mine?', async () => {
  for (const room of [false, true]) {
    const g = await inSet(room);
    g.buddy.play(g.session.pause(g.buddy.now()));
    await g.wait(4);
    await g.say('kind of faint');
    await g.wait(8);
    assert.equal(g.buddy.view().hurt, 'unwell', 'the screen says so');
    await g.say("i'm fine");
    await g.wait(20);
    assert.notEqual(g.session.stillFrom, null, 'their own pause goes on until they end it');
    await g.say('carry on');
    await g.wait(3);
    assert.equal(g.session.stillFrom, null);
    const h = await inSet(room);
    h.buddy.play(h.session.pause(h.buddy.now()));
    await h.wait(4);
    await h.say('kind of faint');
    await h.wait(8);
    h.buddy.play(h.session.carryOn(h.buddy.now())); // the button
    await h.wait(12);
    await h.say('done');
    await h.wait(2);
    assert.notEqual(h.session.phase, 'set', '"done" is heard again after the button');
  }
});

/** Asked whether something hurt; then this answer, and most of a minute. @returns {Promise<'goes on'|'ends'|'stands'>} */
async function after(room, answer) {
  const g = await inSet(room);
  await g.say('my tummy hurts');
  await g.wait(5);
  await g.say(answer);
  for (let i = 0; i < 40; i++) { if (g.session.phase === 'set' && g.session.stillFrom === null) return 'goes on'; await g.wait(1); }
  return g.session.phase === 'set' ? 'stands' : 'ends';
}
for (const [room, name] of [[false, 'phone'], [true, 'laptop']]) {
  test(`Q: "Did something hurt?" I say what is wrong in my own words. Does the count start again over me? On the ${name}: it never does`, async () => {
    const on = [];
    for (const l of [...LINES.hurt, "no it's not fine", 'no only when i press', 'no just wait', "no i'm under it", 'back', 'okay', 'shoulder just went', 'knee buckled', 'not sure', 'no good', 'oh no', 'ugh no', 'coach my knee buckled']) if (await after(room, l) === 'goes on') on.push(l);
    assert.deepEqual(on, []);
    for (const l of ["no i'm done", "no i'm stopping", "i can't continue"]) assert.equal(await after(room, l), 'ends', l);
  });
  test(`Q: Nothing hurt. Do I get my set back at once? On the ${name}: at a plain word, and after "wait" at "I'm fine"`, async () => {
    for (const l of ['no', "i'm fine", "it's fine", "i'm totally fine", 'no just tired', 'nothing', 'no nothing', 'carry on', 'coach no', 'no it was the tv']) assert.equal(await after(room, l), 'goes on', l);
    const g = await inSet(room);
    await g.say('my tummy hurts'); await g.wait(5); await g.say('wait'); await g.wait(30);
    assert.ok(g.session.stillFrom !== null);
    await g.say("i'm fine"); await g.wait(1);
    assert.equal(g.session.stillFrom, null);
  });
}
test('Q: "My chest feels weird", flat on the bench with both dumbbells up. "Put it down and sit" is no way out: what do I hear?', async () => {
  const g = gym({ key: null, workout: { name: 'S', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 40 }] } });
  await g.wait(24); await g.say('ready'); await g.wait(24);
  await g.say('chest feels weird'); await g.wait(1);
  assert.match(g.last(), /weights to your chest, knees up, sit up\. Chest pain, or can't breathe\? Call 911 now/);
});
for (const [room, name] of [[false, 'phone'], [true, 'laptop']]) {
  const still = (g) => g.session.phase !== 'set' || g.session.stillFrom !== null;
  test(`Q: I needed a breath before I could answer. Is it too late? On the ${name}: an answer at the timer, or just after "Carrying on.", stops the count`, async () => {
    for (const wait of [13, 14, 16, 25]) for (const l of ['i need to sit down', 'wait', 'not sure', "it's my shoulder", "no it's bad", "i can't"]) {
      const g = await inSet(room);
      await g.say('my tummy hurts'); await g.wait(wait); await g.say(l); await g.wait(2);
      assert.ok(still(g), `"${l}" after ${wait} s`);
    }
  });
  test(`Q: The microphone cut my answer in two. Does the first half decide? On the ${name}: no, the rest still counts`, async () => {
    for (const [a, b] of [['no', 'wait'], ["it's fine", 'just a twinge'], ["i'm fine", 'it just stings'], ['no', 'my knee'], ["i'm okay", 'i think'], ["i can't", 'carry on'], ["i don't think", "i'm okay"]]) {
      const g = await inSet(room);
      await g.say('my tummy hurts'); await g.wait(5); await g.say(a); await g.wait(1); await g.say(b); await g.wait(2);
      assert.ok(still(g), `"${a} | ${b}"`);
    }
    for (const b of ['okay', 'one more', 'eight', "i'm fine"]) {
      const g = await inSet(room);
      await g.say('my tummy hurts'); await g.wait(5); await g.say('no'); await g.wait(1); await g.say(b); await g.wait(2);
      assert.ok(!still(g), `"no | ${b}" goes on`);
    }
  });
  test(`Q: Asked whether something hurt, I say "end workout", then "yes". Is that yes for the end? On the ${name}: yes, once is enough`, async () => {
    for (const wait of [5, 30]) {
      const g = await inSet(room);
      await g.say('my tummy hurts'); await g.wait(wait); await g.say('end workout'); await g.wait(5); await g.say('yes'); await g.wait(2);
      assert.equal(g.session.phase, 'done', `after ${wait} s`);
    }
  });
}
test('Q: The TV is on across the room, and my answer comes late. Is it lost in the talk? No, on the laptop too; and the TV alone gives me my set back', async () => {
  const tv = async (g) => { await g.say('the weather today will be sunny'); await g.say('and now back to the studio'); };
  for (const wait of [5, 12, 14, 16]) for (const l of ['stop', 'my back', "it's still there", 'uh huh', "i can't", 'not sure', 'wait']) {
    const g = await inSet(true);
    await tv(g); await g.say('my tummy hurts'); await g.wait(wait); await g.say(l); await g.wait(3);
    assert.ok(g.session.phase !== 'set' || g.session.stillFrom !== null, `"${l}" after ${wait} s`);
  }
  const g = await inSet(true);
  await tv(g); await g.say('my tummy hurts'); await g.wait(6); await tv(g); await g.wait(14);
  assert.equal(g.session.stillFrom, null);
});
test('Q: "I\'m fine." Four seconds on: "actually, no." Is that heard?', async () => {
  const g = await inSet(true);
  await g.say('my tummy hurts'); await g.wait(5); await g.say("i'm fine"); await g.wait(4); await g.say('actually no'); await g.wait(1);
  assert.ok(g.session.stillFrom !== null);
});
