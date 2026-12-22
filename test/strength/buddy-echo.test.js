// The buddy's own voice in the microphone, taken out word by word (buddy-echo.js). Two ways to be wrong: losing the
// lifter's words (the first voice ride) and answering our own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Echo, KEEP_MS } from '../../src/strength/buddy-echo.js';

const at = (line, ms = 0) => {
  let t = 1000;
  const e = new Echo({ now: () => t });
  e.said(line);
  t += ms;
  return e;
};
const REST = "Rest 75. Next one's 20 pounds, same again.";

test('four of its words in a row are its voice; three may be a coincidence', () => {
  assert.equal(at(REST).strip("Rest 75 next one's"), '');
  assert.equal(at(REST).strip('do I rest 75 next time'), 'do I rest 75 next time');
  assert.equal(at(REST).strip('pounds same again is what I meant to say'), 'pounds same again is what I meant to say');
});

test('only its words go: what the lifter said around them stays, first word and last', () => {
  assert.equal(at(REST).strip("rest 75 next one's hang on my grip went"), 'hang on my grip went');
  assert.equal(at(REST).strip('my grip went 20 pounds same again'), 'my grip went');
  assert.equal(at(REST).strip("well rest 75 next one's okay"), 'well okay');
});

test('a word or two over its voice: an echo only if they are its words in its order', () => {
  assert.equal(at(REST).strip('same again', { over: true }), '');
  assert.equal(at(REST).strip('rest', { over: true }), '');
  assert.equal(at(REST).strip('again same', { over: true }), 'again same');
  assert.equal(at(REST).strip('too heavy', { over: true }), 'too heavy');
  assert.equal(at(REST).strip('same again'), 'same again', 'not over its voice: the lifter may mean it');
});

test('its words can turn up for 12 seconds, then they are the lifter repeating them', () => {
  const said = "rest 75 next one's 20 pounds";
  assert.equal(at(REST, KEEP_MS - 1).strip(said), '');
  assert.equal(at(REST, KEEP_MS).strip(said), said);
  assert.equal(new Echo().strip(said), said, 'nothing said yet');
  assert.equal(new Echo().strip(null), '');
});

test('a line it said a moment before still counts, but short words over it only match the line playing now', () => {
  const e = at(REST);
  e.said('Go. Set 1 of 3.');
  assert.equal(e.strip("rest 75 next one's 20"), '');
  assert.equal(e.strip('same again', { over: true }), 'same again');
});

test('stops talking for the lifter, not for its own half-heard voice', () => {
  assert.equal(at(REST).likely('next ones twenty pounds same'), true, 'four of five are its words');
  assert.equal(at(REST).likely('same again but lighter please'), false, 'two of five');
  assert.equal(at(REST).likely('same pounds next hang on'), true, 'three of five');
  assert.equal(at(REST).likely(''), false);
  assert.equal(new Echo().likely('next one'), false);
});
