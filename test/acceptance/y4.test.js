/**
 * Y4: two rider questions a blind round tripped on, written before the build
 * that answers them (LESSONS.md).
 *
 * hist-02: "Which of these rides were easy ones?" A row said "Easy ride" and
 * "heart rate Z4" side by side; Z4 sounds hard. The tag was the heart-rate
 * zone the steady ride spent most time in, while the effort word comes from
 * power, so the row argued with itself and didn't help say easy or hard.
 *
 * sum-06: "I only wore my strap. Did I still get a load, and can I trust it?"
 * The caveat on a heart-rate load sat folded under "What they rest on", and
 * FTP lines showed on a ride with no power.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { historyScreen, summaryScreen } from '../../tools/ux-eval/screens.mjs';

const rows = () => historyScreen({ profile: 'new' }).screen.split('\n').filter((l) => l.startsWith('[button:'));

test('hist-02: no past-rides row names a heart-rate zone beside its effort word', () => {
  for (const row of rows()) assert.doesNotMatch(row, /heart rate Z\d/, row);
});

test('hist-02: the easy ride reads Easy ride; the tempo ride reads Moderate ride (F-20, F-39); each row still says what the ride was', () => {
  const screen = historyScreen({ profile: 'new' }).screen;
  assert.match(screen, /Dec 12.{0,60}Easy ride \(whole ride 55% of FTP\)/);
  // Dec 18 held 33 min of tempo, which feels 3–4 of 10 on Coggan's scale, so past rides call it moderate, not easy
  assert.match(screen, /Dec 18 · Moderate ride \(feels 3–4 of 10\) · Load 53 · 60:00 · 60 steady minutes · brisk group-ride pace · 33 min in Z3, tempo/);
  assert.doesNotMatch(screen, /Dec 18.{0,60}Easy ride/);
});

const strap = () => summaryScreen({ ride: 'strap', profile: 'owner' }).screen;
const section = (text, from, to) => text.slice(text.indexOf(from), to ? text.indexOf(to) : undefined);

test('sum-06: the heart-rate load caveat sits beside the load, above the fold, in one short line', () => {
  // since F-62 both open the summary in its bottom line, the load on the big line and the caveat right under it
  const hard = section(strap(), '[After-ride summary]', 'What did it train?');
  assert.match(hard, /load 73 from heart rate/);
  // P-342: its reassuring half on the load's own line, its warning on the next, each short
  const lines = hard.split('\n');
  const at = lines.findIndex((l) => /load 73 from heart rate, close on steady riding/.test(l));
  assert.ok(at >= 0, `caveat beside the load:\n${hard}`);
  assert.match(lines[at + 1], /low on short, hard efforts/);
  for (const l of lines.slice(at, at + 2)) assert.ok(l.length <= 80, `short lines: ${l}`);
});

test('sum-06: the caveat is said once, not again under "What they rest on"', () => {
  const s = strap();
  assert.equal(s.match(/low on short, hard efforts/g).length, 1);
  assert.equal(s.match(/close on steady riding/g).length, 1);
});

test('sum-06: the head says "heart rate" once, not "by heart rate load 73 from heart rate"', () => {
  const head = section(strap(), 'How hard was it?', '▸ What').split('\n')[1];
  assert.equal(head.match(/heart rate/g).length, 1, head);
});

test('sum-06: a ride with no power shows no FTP lines', () => {
  const s = strap();
  assert.doesNotMatch(s, /FTP/, 'no FTP question, key line or basis on a strap-only ride');
  // the key still explains the load and the zones, in heart-rate terms
  assert.match(s, /An hour at your threshold heart rate scores about 100/);
  assert.match(s, /Heart-rate zones run Z1/);
});

test('sum-01: a ride with power keeps its FTP question and key', () => {
  const s = summaryScreen({ ride: 'easy', profile: 'new' }).screen;
  assert.match(s, /Is my FTP still right\?/);
  assert.match(s, /What FTP, load and the zones mean/);
  assert.match(s, /An hour at FTP scores 100/);
});

test('hist-02: listTitle drops only a steady ride\'s heart-rate zone, on saved titles too', async () => {
  const { listTitle } = await import('../../src/titles.js');
  assert.equal(listTitle('45 steady minutes, heart rate Z2'), '45 steady minutes');
  for (const t of ['5 × 3 min VO2', '6 hard efforts, mostly Z5', '40 minutes, mostly Z2', '40 minutes, mostly heart rate Z3']) assert.equal(listTitle(t), t);
  assert.equal(listTitle(undefined), null);
});
