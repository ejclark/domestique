/**
 * Views with no sensor to fill them (ADR 0064). Eric, Dec 22: with no heart rate or power hardware connected those views
 * are "effectively meaningless"; "I feel like we should filter that out", though people "might be interested in like the
 * capabilities". So a real ride leaves them out, a practice ride shows them all, and one lost mid-ride keeps its place.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sensed } from '../../src/sensed.js';
import { fills, lineOf, needLine, neighbor, waiting } from '../../src/views.js';

const on = (o) => Sensed.kindsOf(o);

test('Q: Nothing is connected: which screens do I swipe through? The ones that still say something', () => {
  assert.deepEqual(lineOf('overview', { sensed: [] }), ['overview', 'data', 'lab']);
  assert.equal(neighbor('overview', 1, { sensed: [] }), 'data');
  assert.deepEqual(lineOf('overview', { sensed: [], trial: true, added: ['focus', 'dial', 'lap', 'all'] }), ['overview', 'lap', 'all', 'data', 'lab'], 'Loop and Workout run on time');
});

test('Q: Only my strap, or only my pedals: do I get that one, and the views either can fill?', () => {
  assert.deepEqual(lineOf('overview', { sensed: ['hr'] }), ['overview', 'heart', 'data', 'lab']);
  assert.deepEqual(lineOf('overview', { sensed: ['power'], lead: 'power', trial: true }), ['overview', 'pwr', 'power', 'data', 'lab']);
  for (const k of ['hr', 'power']) for (const v of ['focus', 'dial']) assert.ok(fills(v, [k]), `${v} with ${k}`);
  assert.deepEqual(lineOf('overview', { sensed: ['hr', 'power'] }), lineOf('overview'));
});

test('Q: The practice ride, or before any ride: is every view there to look at?', () => {
  assert.deepEqual(lineOf('overview', { sensed: undefined }), ['overview', 'heart', 'pwr', 'data', 'lab']);
  const s = new Sensed();
  s.start({ practice: true });
  assert.equal(s.kinds, null);
  assert.equal(s.add(['hr']), false, 'nothing to add to all of them');
});

test('Q: My strap drops out mid-ride: does Heart rate stay? Yes, until the next ride', () => {
  const s = new Sensed();
  s.start({ now: ['hr'] });
  assert.equal(s.add([]), false);
  assert.deepEqual(s.kinds, ['hr']);
  s.start({});
  assert.deepEqual(s.kinds, []);
});

test('Q: A sensor connects after I start: does its view join, once?', () => {
  const s = new Sensed();
  s.start({});
  assert.equal(s.add(['power']), true);
  assert.equal(s.add(['power']), false);
  assert.deepEqual(s.kinds, ['power']);
});

test('Q: The page came back mid-ride, sensors still to tap: are the views of that ride still there?', () => {
  const s = new Sensed();
  s.start({ samples: [{ watts: 0, hr: null }, { watts: 180, hr: 120 }] });
  assert.deepEqual([...s.kinds].sort(), ['hr', 'power']);
  s.start({ samples: [{ watts: null, hr: null }] });
  assert.deepEqual(s.kinds, []);
});

test('Q: What counts as connected? Linked, or read in the last seconds; not one that went quiet before the ride', () => {
  assert.deepEqual(on({ linked: () => false, lastAt: { hr: 1000 }, lost: () => false }), ['hr']);
  assert.deepEqual(on({ linked: () => false, lastAt: { hr: 1000 }, lost: () => true }), []);
  assert.deepEqual(on({ linked: (k) => k === 'power', lastAt: {}, lost: () => false }), ['power'], 'pedals still asleep are connected');
});

test('Q: Where did Heart rate go? The Lab stop says which views need what', () => {
  assert.equal(needLine(waiting({ sensed: [] }), []), 'Heart rate and Power need a sensor');
  assert.equal(needLine(waiting({ sensed: ['power'] }), ['power']), 'Heart rate needs a strap');
  assert.equal(needLine(waiting({ sensed: ['hr'] }), ['hr']), 'Power needs a power meter');
  assert.equal(needLine(waiting({ sensed: [], added: ['dial'] }), []), 'Heart rate, Power and Dial need a sensor');
  assert.equal(needLine(waiting({}), undefined), 'it joins your swipe line');
});
