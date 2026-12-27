/** "A pure side view", "zoom in on that" (Eric, Dec 26): said or done by hand, in a set and in a rest, and never taken for something else. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewIn, drawsNow, wireLook, cornerFor, LOOK_MS } from '../../src/strength/look-round.js';
import { parseHeard } from '../../src/strength/heard.js';
import { meantFor } from '../../src/strength/plain-talk.js';

const VIEWS = {
  side: ['side', 'side view', 'Side view, please.', 'show me the side', 'from the side', 'can I see it from the side', 'pure side view', 'let me see that from the side', 'show me the side angle'],
  front: ['front', 'front view', 'show me from the front', 'can you turn him to the front'], behind: ['from behind', 'back view', 'show me from behind'], above: ['from above', 'top view'],
  other: ['other side view', 'from the opposite side'], closer: ['closer', 'zoom in', 'zoom in on that', 'get closer', 'come closer', 'move in closer', 'closer please'], away: ['zoom out', 'pull back', 'show me all of him'],
  left: ['turn left', 'turn it to the left', 'rotate left'], right: ['turn right', 'rotate', 'turn him around', 'spin him around'], home: ['normal view', 'back to normal', 'reset the view', 'go back to the normal view'],
};
test('every way to ask for a view is that view, in a set and in a rest', () => {
  for (const [view, said] of Object.entries(VIEWS)) for (const t of said) for (const at of ['set', 'rest', 'ready']) { const c = meantFor(t, at); assert.deepEqual([c?.type, c?.view], ['view', view], `"${t}" in a ${at}: ${JSON.stringify(c)}`); }
});
test('what meant something else still does', () => {
  for (const [t, type] of [['closer to failure', 'closer'], ['push me harder', 'closer'], ['go back', 'back'], ['back', 'back'], ['from the top', 'recount'], ['back to the set', 'undo'], ['go back to step two', 'step2'], ['show me', 'show'], ['go', 'ready'], ['next', 'done'], ['go lighter', 'lighter'], ['show me again', 'show']]) assert.equal(parseHeard(t)?.type, type, t);
  for (const t of ['other side', 'the other side', 'right', 'left', 'my left side hurts', 'turn it up', 'turn the count off', 'my back', 'back hurts', 'the side door is open', 'in the front row', 'that is right', 'ten on the left side', 'he came in from behind to win it', 'the view is great', 'look at that']) assert.equal(viewIn(t.toLowerCase()), null, t);
});
test('the chalk is there while he learns or rests, and gone before the set gets hard', () => {
  assert.ok(drawsNow({ phase: 'rest' }) && drawsNow({ phase: 'ready' })); assert.deepEqual([0, 1, 2, 9].map((reps) => drawsNow({ phase: 'set', reps, now: 1e6 })), [true, true, false, false]);
  assert.equal(drawsNow({ phase: 'set', reps: null, now: 1e6 }), false, 'a lift he knows'); assert.equal(drawsNow({ phase: 'set', reps: 7, turnedAt: 1e6, now: 1e6 + LOOK_MS - 1 }), true, 'he turned him to look'); assert.equal(drawsNow({ phase: 'set', reps: 7, turnedAt: 1e6, now: 1e6 + LOOK_MS }), false); assert.equal(drawsNow({ phase: 'checkin' }), false);
});
test('a tap is not a drag; a drag turns him, two fingers bring him nearer, and it is over when the last one lifts', () => {
  const el = () => { const on = {}; return { on, dataset: {}, kids: [], clientHeight: 400, append(...k) { this.kids.push(...k); }, setAttribute(k, v) { this[k] = v; }, addEventListener: (t, f) => { on[t] = f; }, fire(t, o) { on[t]({ button: 0, pointerId: 1, preventDefault() {}, ...o }); } }; };
  const was = globalThis.document; globalThis.document = { createElement: el };
  try {
    const stage = el(), fig = el(), did = []; let view = null, there = true;
    const look = wireLook({ stage, fig, turn: (n) => { did.push(n); view = n === 'home' ? null : n; return true; }, drag: (w) => did.push(['drag', ...w.map((x) => Math.round(x * 100))]), zoom: (z) => did.push(['zoom', z > 0]), now: () => view, can: () => there, after: () => did.push('over') });
    fig.fire('pointerdown', { clientX: 0, clientY: 0 }); fig.fire('pointermove', { clientX: 3, clientY: 2 }); fig.fire('pointerup', {}); assert.deepEqual(did, [], 'a tap');
    fig.fire('pointerdown', { clientX: 0, clientY: 0 }); fig.fire('pointermove', { clientX: 40, clientY: 0 }); fig.fire('pointerup', {}); assert.deepEqual(did.splice(0), [['drag', 10, 0], 'over']);
    fig.fire('pointerdown', { clientX: 0, clientY: 0 }); fig.fire('pointerdown', { pointerId: 2, clientX: 0, clientY: 50 }); fig.fire('pointermove', { pointerId: 2, clientX: 0, clientY: 90 }); assert.deepEqual(did.splice(0), [['zoom', true]]); fig.fire('pointerup', {}); fig.fire('pointerup', { pointerId: 2 }); did.length = 0;
    const [box, line] = stage.kids, back = box.kids.at(-1); look.draw({ buttons: true, hears: true }); assert.deepEqual([box.hidden, back.hidden, line.hidden], [false, true, true]);
    box.kids[0].on.click(); look.draw({ buttons: false, hears: true }); assert.equal(did.pop(), 'side'); assert.deepEqual([box.hidden, back.hidden, line.hidden, line.textContent], [true, false, false, 'Side · say “back”']);
    there = false; look.draw({ buttons: true, hears: true }); assert.ok(box.hidden && line.hidden, 'no 3D: nothing to turn'); fig.fire('pointerdown', { clientX: 0, clientY: 0 }); fig.fire('pointermove', { clientX: 90, clientY: 0 }); assert.equal(did.length, 0);
  } finally { globalThis.document = was; }
});
for (const room of [false, true]) test(`said with hands full${room ? ', on the laptop across the room' : ''}: the camera hears it in a set and in a rest, and the set and the clock do not`, async () => {
  const { gym } = await import('./buddy-gym.js'), asked = []; let turned = false;
  const g = gym({ key: null, room, turned: () => turned, teach: (w) => { if (!w.startsWith('view:')) return false; if (w === 'view:back') { const was = turned; turned = false; if (was) asked.push(w); return was; } turned = true; asked.push(w); return true; } });
  await g.say("I'm ready"); await g.wait(20); const set = g.session.i, before = g.session.log.length;
  await g.say('side view'); await g.wait(2); await g.say('zoom in'); await g.wait(2); await g.say('go back'); await g.wait(2);
  assert.deepEqual(asked.splice(0), ['view:side', 'view:closer', 'view:back']); assert.deepEqual([g.session.phase, g.session.i, g.session.log.length], ['set', set, before]);
  await g.wait(40); await g.say('done'); await g.wait(12); assert.equal(g.session.phase, 'rest'); const log = g.session.log.length, said = g.spoken.length;
  await g.say('show me from the front'); await g.wait(2); assert.deepEqual(asked.splice(0), ['view:front']); await g.say('go back'); await g.wait(1); assert.deepEqual([asked.pop(), g.session.phase, g.session.log.length], ['view:back', 'rest', log], 'his set is not taken back'); assert.ok(g.spoken.length - said <= 1, 'the picture is the answer');
  await g.say('go back'); await g.wait(1); assert.equal(g.session.phase, 'set', 'nothing turned: it means the set, as before');
});

test('the buttons stand in the corner he leaves free, on his right when both are', () => {
  const box = { left: 700, right: 1400, top: 200 }, tall = [[1040, 230], [1060, 500], [1050, 760]], bent = (head) => [[head, 260], [1050, 250], [1050, 600]];
  assert.equal(cornerFor(tall, box), 'right'); assert.equal(cornerFor(bent(1330), box), 'left'); assert.equal(cornerFor(bent(770), box), 'right');
  assert.equal(cornerFor([[1300, 300], [780, 300]], box), 'right', 'in both: no jump for nothing'); assert.equal(cornerFor([], box), 'right');
});
