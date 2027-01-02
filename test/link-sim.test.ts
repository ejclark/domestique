import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimLink, fakeCode, FRIEND } from '../src/link-sim.ts';
import { expand } from '../src/link-code.ts';
import { readPacket } from '../src/duo.ts';

const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

test('A pretend phone makes real codes, so the sheet shows what a rider would see', () => {
  for (const t of ['o', 'a'] as const) {
    const d = expand(fakeCode(t));
    assert.equal(d?.type, t === 'o' ? 'offer' : 'answer');
  }
});

test('Hosting in Simulate: Sam replies, you scan it, and the link opens', async () => {
  const link = createSimLink({ delay: 0 });
  const states = [];
  link.onState = (s) => states.push(s);
  const code = await link.host();
  assert.equal(expand(code).type, 'offer');
  assert.equal(expand(link.friendCode).type, 'answer');
  await assert.rejects(link.finish(code), /not a reply code/);
  await link.finish(link.friendCode);
  await tick();
  assert.ok(link.open);
  assert.deepEqual(states, ['open']);
});

test('Joining in Simulate: your reply opens the link once Sam scans it', async () => {
  const link = createSimLink({ delay: 0 });
  await assert.rejects(link.join(fakeCode('a')), /not a host code/);
  const reply = await link.join(fakeCode('o'));
  assert.equal(expand(reply).type, 'answer');
  await tick();
  assert.ok(link.open);
});

test('Sam rides your effort and answers each packet like a real phone', async () => {
  const link = createSimLink({ delay: 0, rand: () => 0.5 });
  const got = [];
  link.onMessage = (m) => got.push(m);
  link.send('{"p":1}');
  assert.equal(got.length, 0, 'nothing before the link opens');
  await link.join(fakeCode('o'));
  await tick();
  link.send(JSON.stringify({ v: 1, id: 'r1', n: 'Eric', t: 1000, p: 1.02, c: 92 }));
  const sam = readPacket(got[0]);
  assert.equal(sam.id, FRIEND.id);
  assert.equal(sam.n, 'Sam');
  assert.ok(Math.abs(sam.p - 1.02) < 0.05, `Sam at ${sam.p}`);
  assert.ok(Math.abs(sam.w - 1.02 * FRIEND.ftp) < 15);
  link.close();
  assert.equal(link.open, false);
});
