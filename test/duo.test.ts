import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePacket, readPacket, createRoom, rows, together, STALE_MS, GONE_MS, MAX_RIDERS } from '../src/duo.ts';
import { rowHtml } from '../tools/ux-eval/group-panel.mts';
import { madeUp } from '../tools/types/made-up.mts';

const anchors = { power: 200, hr: 180 };

test('Your packet carries shares of your own FTP and max HR, plus raw numbers', () => {
  const p = makePacket('me', 'You', { watts: 210, hr: 153, rpm: 91.4 }, anchors, 5);
  assert.deepEqual(p, { v: 1, id: 'me', n: 'You', t: 5, p: 1.05, w: 210, h: 0.85, b: 153, c: 91 });
  const idle = makePacket('me', 'You', { watts: null, hr: null, rpm: null }, anchors, 5);
  assert.equal(idle.p, null);
  assert.equal(idle.c, null);
});

test('A packet from another phone survives the trip as text', () => {
  const p = makePacket('pat-1', 'Pat', { watts: 250, hr: 160, rpm: 88 }, { power: 250, hr: 190 }, 9);
  assert.deepEqual(readPacket(JSON.stringify(p)), { id: 'pat-1', n: 'Pat', t: 9, p: 1, w: 250, h: 0.84, b: 160, c: 88 });
});

test('Bad or hostile packets change nothing', () => {
  assert.equal(readPacket('not json'), null);
  assert.equal(readPacket('{"v":2,"id":"x"}'), null);
  assert.equal(readPacket('{"v":1}'), null);
  assert.equal(readPacket('x'.repeat(500)), null);
  const p = readPacket({ v: 1, id: 'a<b>', n: '<img src=x onerror=alert(1)>Sam', p: 99, w: -5, h: 'hi', b: 900, c: 50 });
  assert.equal(p.id, 'ab');
  assert.equal(p.n, 'img srcx one');
  assert.ok(!/[<>=]/.test(p.n));
  assert.equal(p.p, 3);
  assert.equal(p.w, 0);
  assert.equal(p.h, null);
  assert.equal(p.b, 240);
});

test('Rows put you first, compare by share, and mark a quiet rider as signal lost', () => {
  const room = createRoom('me');
  room.hear(readPacket({ v: 1, id: 'alex', n: 'Alex', p: 1.12, w: 291, h: 0.88, b: 160, c: 86 }), 0);
  room.hear(makePacket('me', 'You', { watts: 220, hr: 160, rpm: 92 }, anchors), 0);
  const [me, alex] = rows(room, 1000);
  assert.equal(me.name, 'You');
  assert.equal(me.pct, '110%');
  assert.equal(alex.pct, '112%');
  assert.equal(alex.watts, '291 W');
  assert.equal(me.zone, alex.zone);
  assert.deepEqual(together([me, alex]), { text: 'Together in Z5', all: true });
  room.hear(makePacket('me', 'You', { watts: 220, hr: 160, rpm: 92 }, anchors), STALE_MS + 10);
  const later = rows(room, STALE_MS + 10);
  assert.equal(later[1].stale, true);
  assert.equal(together(later).text, '');
  assert.match(rowHtml(later[1]), /signal lost/);
  room.sweep(GONE_MS + 10);
  assert.equal(rows(room, GONE_MS + 10).length, 1);
});

test('Together names the rider out of your zone and how far', () => {
  const r = (id, zone, you = false) => ({ id, name: id, you, stale: false, zone });
  assert.equal(together(madeUp([r('You', 3, true), r('Alex', 1)])).text, 'Alex 2 zones easier');
  assert.equal(together(madeUp([r('You', 3, true), r('Alex', 4), r('Pat', 3), r('Sam', 1)])).text, 'Alex 1 zone harder, +1 more');
});

test('A room holds at most six riders', () => {
  const room = createRoom('me');
  for (let i = 0; i < MAX_RIDERS + 2; i++) room.hear(readPacket({ v: 1, id: `r${i}`, n: 'R' }), 0);
  assert.equal(room.riders.size, MAX_RIDERS);
});

test('Row markup escapes names', () => {
  const html = rowHtml({ id: 'x', name: 'A&B', you: false, stale: false, zone: 2, pct: '90%', watts: '200 W', hr: '80%', bpm: '150 bpm', rpm: '88' });
  assert.match(html, /A&#38;B/);
  assert.match(html, /<em>Z3<\/em>/);
});

test("The panel leaves out what the dial shows, and colours a friend's zone against yours", async () => {
  const { rowHtml } = await import('../tools/ux-eval/group-panel.mts');
  const base = { name: 'X', stale: false, pct: '100%', watts: '200 W', hr: '70%', bpm: '133 bpm', rpm: '90' };
  const you = rowHtml({ ...base, you: true, zone: 3 }, 3);
  assert.doesNotMatch(you, /200 W|133 bpm|>90</);
  assert.match(rowHtml({ ...base, you: false, zone: 3 }, 3), /data-match="same"/);
  assert.match(rowHtml({ ...base, you: false, zone: 4 }, 3), /data-match="off".*200 W.*133 bpm/);
});
