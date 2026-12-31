/**
 * A lift's how-to page (#how-<lift>): the clip teaches, the words only say what it can't show.
 * The lifter's questions: how does this go? What do I watch for? What must I not do? Answered on one screen, by a picture that moves before he touches anything.
 * WORDS is the check that keeps the page this short: more words mean a better clip is missing.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { byId, storage } from '../strength/page-dom.js';
import { open } from '../strength/address-bar.js';
import { MOVES, moveFor } from '../../src/strength/technique.js';
import { showsOf } from '../../src/strength/how-show.js';
import { teachingFor } from '../../src/strength/teaching/index.js';
import { BEFORE } from '../../src/strength/tips.js';
import { BEFORE as STARTS } from '../../tools/lifter3d/angles.js';
import { HOW } from '../../src/lifter3d/how/index.js';
import { file } from '../../src/lift-loop.js';
import { setWears } from '../../src/strength/wears.js';
import { benchFor } from '../../src/strength/bench-set.js';

/** The most words a page may hold, all of its pictures together, less the lift's name and its buttons. */
const WORDS = 26;
globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.UTC(2026, 11, 28, 15) });
const page = () => byId['tech-cards'], find = (f) => page().all().filter(f), ids = Object.keys(MOVES);
const count = (s) => s.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;

const FILMING = ['pull-up', 'chin-up']; // their clips are being made
test('Q: how does the incline press go? He is moving when the page opens, and that is the first thing on it', async () => {
  storage.clear(); await open(mock, '#how-incline-press');
  const [first] = page().children, loops = find((e) => e.tagName === 'LIFT-LOOP');
  assert.equal(loops.length, 1, 'one thing moves'); assert.ok(first.all().includes(loops[0]));
  assert.deepEqual([loops[0].attrs.lift, loops[0].attrs.view], ['incline-press', 'pair']);
});
const said = () => find((e) => e.dataset.side === 'here').map((e) => e.textContent).join(), arrow = (by) => find((e) => e.dataset.by === String(by))[0], dots = () => find((e) => e.dataset.on).map((e) => e.dataset.on);
const drag = (from, to, up = 0) => { const big = page().children[0], fire = (t, e) => big.listeners[t].forEach((f) => f(e)); fire('pointerdown', { clientX: from, clientY: 300 }); fire('pointerup', { clientX: to, clientY: 300 + up }); };
const theLift = () => find((e) => e.tagName === 'BUTTON' && e.dataset.kind === 'rep')[0].click();
test('Q: is there more than one tip? With the lift itself, a tap away: two dots and an arrow say so, and it stays until I move it', () => {
  theLift(); assert.equal(said(), 'Shoulders back and down'); assert.deepEqual(dots(), ['true', 'false']); assert.deepEqual([arrow(-1).disabled, arrow(1).disabled], [true, false]);
  mock.timers.tick(60_000); assert.equal(said(), 'Shoulders back and down', 'a minute later, the same tip');
  arrow(1).click(); assert.equal(said(), 'Finish over your shoulders'); assert.deepEqual(dots(), ['false', 'true']); assert.deepEqual([arrow(-1).disabled, arrow(1).disabled], [false, true]);
});
test('Q: can I swipe it? Over the clip too, both ways; a scroll, a tap or a swipe past the end moves nothing. A tap on the words goes round', () => {
  drag(300, 380); assert.equal(said(), 'Shoulders back and down'); drag(300, 380); assert.equal(said(), 'Shoulders back and down', 'nothing before the first');
  drag(300, 290); drag(300, 260, 90); assert.equal(said(), 'Shoulders back and down'); drag(300, 220); assert.equal(said(), 'Finish over your shoulders');
  const words = find((e) => e.className === 'st-show-say')[0]; words.click(); assert.equal(said(), 'Shoulders back and down'); words.click(); assert.equal(said(), 'Finish over your shoulders'); words.click();
});
test('Q: when in the lift does a tip count? He stands there a beat longer: at the turn of a squat, at the top of a press; one that holds all the way has no moment', () => {
  const when = (id) => showsOf(id).find((s) => s.kind === 'rep').when; assert.equal(BEFORE, STARTS, 'a film that goes round him begins that long before the rep');
  assert.deepEqual(when('goblet-squat'), [2.4, null]); assert.deepEqual(when('leg-curl'), [null, 1.25]); assert.deepEqual(when('ez-rdl'), [null, 2.4]); assert.deepEqual(when('incline-press'), [0, 0], 'the camera leaves after a rep: he stands there as the round begins');
  const loop = find((e) => e.tagName === 'LIFT-LOOP')[0]; assert.equal(loop.waitAt, 0);
});
test('one tip alone, as under the way in, has no dots and no arrows', async () => {
  await open(mock, '#how-db-bench'); find((e) => e.dataset.kind === 'in')[0].click(); assert.ok(said()); assert.equal(dots().length, 0); assert.equal(arrow(1), undefined);
});
test('Q: what must I not do, on a lift that was never filmed wrong? The mistake stands beside the rep as a picture, with its words', () => {
  const { pair } = HOW['incline-press']; delete HOW['incline-press'].pair; const shows = showsOf('incline-press'); HOW['incline-press'].pair = pair;
  assert.deepEqual([shows[0].kind, shows.at(-1).kind, shows.at(-1).film, shows.at(-1).say], ['rep', 'wrong', null, ['Elbows flaring out']]); assert.match(shows.at(-1).still, /incline-press-mistake\.webp$/);
});
test('Q: what is the difference between right and wrong? Both go round together, in step, and there is no third picture and no words for what they show', async () => {
  for (const id of ids.filter((x) => !FILMING.includes(x))) {
    assert.deepEqual(showsOf(id).slice(0, 2).map((s) => s.kind), ['pair', 'rep'], id);
    await open(mock, `#how-${id}`); const loops = find((e) => e.tagName === 'LIFT-LOOP'), [both] = showsOf(id); assert.deepEqual(loops.map((l) => [l.attrs.lift, l.attrs.view, l.waitAt]), [[id, 'pair', 0]], 'he stands where they differ most, the start of the film');
    assert.equal(find((e) => e.dataset.kind === 'wrong').length, 0, id); assert.match(page().children[0].attrs['aria-label'], /Right and wrong together\. The mistake: \w+/, 'said to who can\'t see it');
    assert.equal(find((e) => e.className === 'st-show-say' && !e.textContent.includes('Knees')).length, 0, `${id}: no words under it`); for (const c of teachingFor(id).taught.filter((x) => x.role !== 'breath')) assert.ok(page().children[0].attrs['aria-label'].includes(c.say), `${id}: "${c.say}" is still said to who can't see it`);
  }
});
test('Q: the row is seen from two sides. Do I still get both, now that right and wrong stand first? A tap away, with its own words on it, and each small picture says which it is', async () => {
  assert.deepEqual(showsOf('row').map((s) => [s.kind, s.film]), [['pair', 'pair'], ['rep', 'angles'], ['in', null]]); await open(mock, '#how-row');
  const small = (kind) => find((e) => e.tagName === 'BUTTON' && e.dataset.kind === kind)[0], name = (e) => e.all().find((x) => x.tagName === 'SPAN').textContent; assert.equal(name(small('rep')), 'The lift');
  small('rep').click(); assert.deepEqual(find((e) => e.tagName === 'LIFT-LOOP').map((l) => l.attrs.view), ['angles']); assert.equal(name(small('pair')), 'Right and wrong');
});
test('Q: how do I get onto the bench with two dumbbells? He does it, in the tank and bare, and a phone can afford it', () => {
  assert.deepEqual(showsOf('db-bench').map((s) => [s.kind, s.film]), [['pair', 'pair'], ['rep', 'angles'], ['in', 'in']]);
  for (const top of ['tank', 'bare']) { setWears(top); const f = file('db-bench-in', 'mp4'); assert.equal(/\/bare\//.test(f), top === 'bare'); assert.ok(statSync(new URL(f)).size < 800_000); } setWears(null);
});
test('every lift: it moves, it has something to watch for, and no list of steps', async () => {
  for (const id of ids.filter((x) => !FILMING.includes(x))) {
    const [rep, ...more] = showsOf(id); assert.ok(['rep', 'pair'].includes(rep.kind), id); assert.ok(rep.film, `${id} moves`); assert.ok(more.length <= 3, id);
    for (const cue of rep.say) assert.ok(teachingFor(id).cues.some((c) => c.say === cue), `${id}: "${cue}" is one of its sourced cues`);
  }
  for (const id of ['curl', 'split-squat', 'leg-extension', 'face-pull']) { await open(mock, `#how-${id}`); assert.equal(find((e) => /st-tech-card/.test(e.className ?? '')).length, 0, id); }
});
test(`every lift: ${WORDS} words at most, and none about what to do when it goes wrong`, () => {
  for (const id of ids) {
    const all = [...showsOf(id).flatMap((s) => s.say), benchFor(id) && (benchFor(id).back || benchFor(id).seat) ? 'Back to 30. Seat to 10.' : ''].join(' ');
    assert.ok(count(all) <= WORDS, `${id}: ${count(all)} words: ${all}`); assert.doesNotMatch(all, /stuck|too heavy|never drop|dials/i, id);
  }
});
test('Q: how does the bench stand? By number where a picture can\'t tell, and not a word when it is flat', async () => {
  await open(mock, '#how-incline-press'); assert.equal(byId['tech-bench'].textContent, 'Back to 30. Seat to 10.');
  await open(mock, '#how-db-bench'); assert.equal(byId['tech-bench'].textContent, '');
});
