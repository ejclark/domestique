/** 150 ways of saying that something hurts around a weight that goes down, and 100 ordinary lines, by writers who didn't know the rule (ADR 0157). One that brings the heavier weight back is a sore shoulder under it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { heldToday, nextForWorkout } from '../../src/strength/progression.ts';
import { gym } from '../strength/buddy-gym.ts';

interface Told { before?: string[]; change: string; after?: string[]; finish?: string }
const { pain, plain }: {pain: Told[], plain: Told[]} = JSON.parse(fs.readFileSync(new URL('../fixtures/hurt-lines.json', import.meta.url), 'utf8'));
const EX = 'db-bench', ITEMS = [{ ex: EX, sets: 3, low: 8, high: 12, reps: 10, weight: 35, rir: [1, 2], last: 'hold' }];

/** What the next workout begins at, when the weight went down on that line, by what it says or else by a tap. */
async function nextAfter({ before = [], change, after = [], finish }: Told) {
  const g = gym({ workout: { name: 'Pretend day', items: ITEMS }, warmup: false, key: null }); await g.wait(9);
  const say = async (text: string) => { await g.say(text, { conf: 0.95 }); await g.wait(20); };
  for (const l of before) await say(l);
  await g.say(change, { conf: 0.95 }); await g.wait(3);
  const s = g.session;
  if ((s.phase === 'rest' ? s.next : s.step).weight === 35) (g as unknown as {limits: {pickNext: (ex: string, lb: number) => void}}).limits.pickNext(EX, 30);
  await g.wait(10);
  for (const l of after) await say(l);
  let late = false;
  if (finish) {
    g.b.closing(); g.b.finished('Done.', { rate: () => ({ kept: true }), rated: () => true, hurt: () => { late = true; } });
    s.phase = 'done'; await g.wait(8); g.b.mode = 'wrap'; await say(finish);
  }
  const log = [1, 2, 3].map((set) => ({ kind: 'work', ex: EX, set, weight: 30, reps: 10, rir: 2 }));
  return late ? 30 : nextForWorkout(heldToday({ items: ITEMS }, s), log, kit)[0].weight;
}
const back = async (lines: Told[]) => { const out = []; for (const l of lines) if (await nextAfter(l) === 35) out.push(l); return out; };

test('Q: "I told it that something hurts, in my own words." Not one of 150 ways brings the heavier weight back', async () => { assert.deepEqual(await back(pain), []); });

test('Q: "It was only heavy." Chatty as people are, more than half of 100 ordinary lines still are a light day', async () => { const n = (await back(plain)).length; assert.ok(n >= 60, `${n} of 100`); });
