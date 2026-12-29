/** A pop, a snap, tingling, going numb, sudden weakness, a bruise (src/strength/torn.js): heard in everyday words, answered with "today", and never set off by a cue, a song or a tired muscle. Made-up lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { torn } from '../../src/strength/torn.js';
import { FeltAsk, spotIn } from '../../src/strength/lesson/felt.js';
import { readFelt } from '../../src/strength/lesson/felt-log.js';
import { HurtAsk } from '../../src/strength/hurt-ask.js';
import { readBody } from '../../src/strength/body-log.js';
import { resolveDay } from '../../src/strength/program.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { memoryStorage } from '../../src/strength/store.js';
import { LIFTS } from '../../src/strength/teaching/index.js';

const POP = ['I felt a pop in my shoulder', 'I heard a pop in my arm', 'my chest popped', 'my biceps just snapped', 'whoa something popped in my chest', 'felt something snap in my elbow', 'there was a pop in my shoulder', 'I just felt a pop',
  'I think I heard something pop', 'my shoulder just went pop', 'my left pec tore', 'I think I tore my bicep', 'I felt my bicep tear', 'my shoulder popped out', 'my shoulder made a popping sound', 'felt a loud snap near my elbow', 'oh god my pec just ripped',
  'something gave way in my shoulder', 'I popped something in my chest', 'my forearm snapped', 'is it bad that I felt a pop in my shoulder', 'no I felt a pop', 'big pop in my left shoulder', 'I felt something tear', 'I felt a pop in my back', 'my tricep popped on that one', 'I heard my shoulder pop',
  'I felt a pop in my calf', 'it felt like someone kicked me in the calf', 'like I got kicked in the back of the leg', 'something popped behind my knee'];
const NERVE = ['my arm is tingling', 'my hand is going numb', 'my fingers went numb', 'my arm feels numb', 'tingling in my fingers', 'I have pins and needles in my hand', "there's numbness in my left arm", "I can't feel my hand", "I can't feel my fingers", 'my fingers are tingly', 'my left arm fell asleep', 'my hands are both numb', "my arm's gone numb", 'numb fingers on my right hand', 'my forearm is kind of tingling'];
const WEAK = ['my shoulder is weak all of a sudden', 'my arm suddenly feels weak', 'my right arm just went weak', 'sudden weakness in my arm', 'I suddenly have no strength in my arm', 'all of a sudden my grip is weak', 'I lost all the strength in my left arm', "all of a sudden I can't lift my arm", "suddenly I can't raise my arm", 'my arm just went dead'];
const BRUISE = ['my chest is bruised', "there's a bruise on my arm", 'I got a big bruise on my biceps', 'my arm is all bruised up', 'bruising on my chest', 'my arm is black and blue', 'my biceps is turning purple', "I've got a bruise by my armpit"];

const QUIET = ['pop up', 'pop that weight up for me', 'elbows tucked, snap the bar', 'that song pops', 'my music popped', 'snap my hips at the top', 'snap the hips through', 'an ad popped up on my phone', 'pop it back in the rack', "I'll pop to the bathroom", 'my ears popped', 'I popped a pre workout', 'the band snapped', 'the clip popped off', 'pop the next one on', 'play some pop',
  'my butt popped up off the bench', 'I heard a pop from the speaker', 'I heard a pop in my headphones', 'it popped into my head', 'my delts are popping today', 'my biceps are really popping', 'my abs popped in that photo', "I didn't feel a pop", 'no pop, just tired', 'nothing popped', 'a good snap at the top', 'my knuckles popped', 'snap a picture of my back',
  'my arms are tired', 'my chest is burning', 'my shoulders are on fire', 'my legs are weak today', 'my arms are dead', 'my biceps are fried', 'my grip is weak', 'my left arm is weaker than my right', 'my arms are shot', 'my shoulder is the weak link', "I can't feel my legs", "I can't feel it in my chest", "I can't feel my back working", 'I felt a stretch in my chest', 'my chest is tired', 'my arms are jelly', "I can't lift my arms",
  'my hands are tingling from the pre workout', 'the caffeine makes my hands tingle', 'my fingers are numb from the cold', "my hands aren't numb", 'no tingling', "it isn't numb", 'my ego is bruised', 'I bumped my shin and got a bruise', 'no bruise', 'that bar bruised my hip', 'tear it down', 'I tore my shirt', 'tore up my hands on the bar', 'rip it off the floor', 'all of a sudden it got easy', 'suddenly I feel strong',
  'I tore my pec three years ago', 'I popped my shoulder out last year', 'if I feel a pop I will stop', 'my friend tore his pec', 'her arm went numb', 'he heard a pop in his knee', 'what does numb mean', 'purple dumbbells', 'my chest day', 'two left', 'done', 'ready', 'kick it up five pounds', 'kick up to a handstand', 'my legs are toast', 'a cramp in my calf', 'my calves are burning'];

test('a pop, a snap or a tear is heard in the ways people say it', () => { for (const s of POP) assert.equal(torn(s), 'pop', s); });
test('tingling and going numb', () => { for (const s of NERVE) assert.equal(torn(s), 'numb', s); });
test('weak all at once, not weak from the set', () => { for (const s of WEAK) assert.equal(torn(s), 'numb', s); });
test('a bruise that came by itself', () => { for (const s of BRUISE) assert.equal(torn(s), 'pop', s); });
test('a cue, a song, a pump, a tired muscle, a "no", somebody else: quiet', () => { for (const s of QUIET) assert.equal(torn(s), null, s); });

test('where they felt it: a stretch behind the knee or in the back leg never opens the lower back question, and a cramp is no hit', () => {
  for (const [ex, s, id] of [['rdl', 'back of my knees', 'back-thigh'], ['leg-curl', 'behind my knees', 'back-thigh'], ['sl-rdl', 'back of my knee', 'back-thigh'], ['split-squat', 'my back foot', 'back-leg'], ['split-squat', 'front of my back hip', 'back-leg'], ['reverse-lunge', 'my back foot', 'back-leg'],
    ['rdl', 'my back', 'low-back'], ['rdl', 'my lower back', 'low-back'], ['split-squat', 'low back', 'low-back']]) assert.equal(spotIn(ex, s)?.id, id, `${ex}: ${s}`);
  for (const [ex, s, say] of [['leg-curl', 'a cramp in my hamstring', 'Straighten the leg, let it pass. Next set lighter, feet relaxed.'], ['calf-raise', 'my calf cramped', 'Straighten the leg, let it pass. Next set lighter, feet relaxed.'], ['row', 'I got a cramp in my forearm', 'Stretch it slowly, let it pass. Next set lighter.']]) {
    const said = [];
    const storage = memoryStorage();
    const q = new FeltAsk({ ex, storage, at: 1, kit, now: () => 1, say: (l) => said.push(l) });
    assert.ok(q.mine(s), s);
    q.hear(s);
    assert.deepEqual([said, q.open, readFelt(storage)], [[say], false, []], s);
  }
});

const ask = () => new HurtAsk({ storage: memoryStorage(), workout: resolveDay('u4a', { kit }), kit, now: new Date(2030, 0, 10, 7).getTime() });

test('told before the first lift: that part rests, with no "when does it hurt?", and it says today', () => {
  const h = ask();
  const line = h.hear('I felt a pop in my shoulder yesterday');
  assert.match(line, /^Your shoulders rest today\. Get them looked at today\./);
  assert.deepEqual([h.hurts, h.step], [{ shoulders: 'rest' }, 'more']);
  assert.deepEqual(readBody(h.storage).hurt.map((x) => x.where), [{ shoulders: 'rest' }], 'kept as any other answer, with no word of what it was');
  const where = ask();
  assert.equal(where.hear('something popped'), 'Where does it hurt?');
  assert.match(where.hear('my elbow'), /^Your arms rest today\. Get them looked at today\./);
  const ache = ask();
  assert.equal(ache.hear('my shoulder is sore'), 'When do your shoulders hurt?', 'an ache is asked about as before');
});

test('no teaching line sends a sore or pinching joint on without stopping first', () => {
  const on = Object.entries(LIFTS).filter(([, l]) => /\b(sore|pinch\w*|hurts?|pain\w*)\b/i.test(l.more ?? ''));
  assert.ok(on.length >= 5);
  for (const [ex, l] of on) for (const s of l.more.split(/(?<=\.) /).filter((x) => /\b(sore|pinch\w*|hurts?|pain\w*)\b/i.test(x))) assert.match(s, /stop the set|^Skip it|stay on the flat floor/i, `${ex}: ${s}`);
});
